"""Speech input/output - local-first.

Speech to text   faster-whisper (``base.en`` / ``small.en``) with INT8 quantisation on the CPU.
                 Nothing leaves the PC. Google's web recogniser is only used if you explicitly
                 turn it on (JARVIS_ALLOW_CLOUD_STT=1 and JARVIS_OFFLINE_ONLY=0).
Text to speech   kokoro-onnx (natural voices) or Piper, played through ``sounddevice``.
                 Falls back to the built-in Windows SAPI voice when neither is installed.
Wake word        openWakeWord (custom "Hey Hanzla" model if you provide one) or a VAD-gated
                 Whisper phrase spotter. Off by default; the microphone is never streamed anywhere.

Windows notes
-------------
* Microphone: ``sounddevice`` ships its own PortAudio DLL, so no compiler or PyAudio wheel is needed.
* Every optional engine is imported lazily and reports a plain-language reason when missing, so the
  dashboard can say exactly what to install instead of crashing.
"""

from __future__ import annotations

from array import array
from dataclasses import dataclass
import difflib
import importlib.util
import math
import os
from pathlib import Path
import platform
import queue
import re
import shutil
import subprocess
import threading
import time
from typing import Any, Callable

# Returned as HeardSpeech.error when nothing was said; callers can ignore it quietly.
NO_SPEECH = "no-speech"


@dataclass(frozen=True)
class HeardSpeech:
    text: str
    error: str | None = None


# --------------------------------------------------------------------------- #
# Speech output
# --------------------------------------------------------------------------- #

_POWERSHELL_SPEAK = (
    "Add-Type -AssemblyName System.Speech; "
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
    "$s.Rate = 1; "
    "$s.Speak($env:JARVIS_SPEAK_TEXT)"
)

_speak_lock = threading.Lock()
_current_speech: subprocess.Popen | None = None


def _speech_command(text: str) -> tuple[list[str], dict[str, str]] | None:
    """Return (argv, extra_env) for the platform's native speech command, or None."""
    system = platform.system()
    if system == "Windows":
        return (
            ["powershell", "-NoProfile", "-NonInteractive", "-Command", _POWERSHELL_SPEAK],
            {"JARVIS_SPEAK_TEXT": text},
        )
    if system == "Darwin":
        return (["say", text], {})
    for tool in ("spd-say", "espeak-ng", "espeak"):
        if shutil.which(tool):
            return ([tool, text], {})
    return None


def speak_text(text: str, wait: bool = False) -> bool:
    """Speak ``text`` with the OS voice. Returns False if no voice is available.

    A new call interrupts whatever is still being spoken from a previous call.
    The text is passed through an environment variable (never spliced into a
    command string), so it cannot inject commands.
    """
    global _current_speech

    cleaned = clean_for_speech(text)
    if not cleaned:
        return True

    neural = _neural_speaker
    if neural is not None and neural.available:
        stop_sapi()
        if neural.speak(cleaned, wait=wait):
            return True
        # The neural engine failed on this text; fall through to the Windows voice.

    command = _speech_command(cleaned)
    if command is None:
        return False
    argv, extra_env = command

    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if platform.system() == "Windows" else 0
    with _speak_lock:
        if _current_speech is not None and _current_speech.poll() is None:
            _current_speech.terminate()
        try:
            process = subprocess.Popen(
                argv,
                env={**os.environ, **extra_env},
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=flags,
            )
        except OSError:
            return False
        _current_speech = process

    if wait:
        process.wait()
    return True


def stop_sapi() -> None:
    with _speak_lock:
        if _current_speech is not None and _current_speech.poll() is None:
            _current_speech.terminate()


def stop_speaking() -> None:
    """Silence whichever engine is talking right now."""
    stop_sapi()
    neural = _neural_speaker
    if neural is not None:
        neural.stop()


def clean_for_speech(text: str, limit: int = 1200) -> str:
    """Strip markdown noise so a voice never reads out backticks, asterisks or code fences."""
    text = re.sub(r"```.*?```", " code block. ", text, flags=re.DOTALL)
    text = re.sub(r"[`*_#>]+", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()[:limit]


# Set by configure_speech(); None means "use the Windows SAPI voice".
_neural_speaker: "NeuralSpeaker | None" = None


def configure_speech(speaker: "NeuralSpeaker | None") -> None:
    global _neural_speaker
    _neural_speaker = speaker


def _rms(chunk: bytes) -> float:
    samples = array("h")
    samples.frombytes(chunk[: len(chunk) - (len(chunk) % 2)])
    if not samples:
        return 0.0
    return math.sqrt(sum(s * s for s in samples) / len(samples))


def capture_utterance(
    read_chunk: Callable[[], bytes],
    chunk_seconds: float,
    timeout: float = 5.0,
    phrase_time_limit: float = 10.0,
    silence_seconds: float = 0.9,
    calibrate_seconds: float = 0.5,
    min_threshold: float = 150.0,
    threshold_override: float | None = None,
) -> bytes:
    """Record one spoken phrase from a stream of 16-bit mono chunks.

    Waits up to ``timeout`` seconds for speech to start, then records until
    ``silence_seconds`` of quiet or ``phrase_time_limit`` seconds. Returns b""
    if nothing was said.
    """
    calibration = [_rms(read_chunk()) for _ in range(max(1, round(calibrate_seconds / chunk_seconds)))]
    ambient = sum(calibration) / len(calibration)
    threshold = threshold_override or max(ambient * 3.0, min_threshold)

    pre_roll_chunks = max(1, round(0.3 / chunk_seconds))
    silence_chunks = max(1, round(silence_seconds / chunk_seconds))
    max_wait_chunks = max(1, round(timeout / chunk_seconds))
    max_phrase_chunks = max(1, round(phrase_time_limit / chunk_seconds))

    pre_roll: list[bytes] = []
    recorded: list[bytes] = []
    speaking = False
    quiet_run = 0
    waited = 0

    while True:
        chunk = read_chunk()
        loud = _rms(chunk) >= threshold

        if not speaking:
            pre_roll.append(chunk)
            pre_roll = pre_roll[-pre_roll_chunks:]
            if loud:
                speaking = True
                recorded = list(pre_roll)
                quiet_run = 0
                continue
            waited += 1
            if waited >= max_wait_chunks:
                return b""
            continue

        recorded.append(chunk)
        quiet_run = 0 if loud else quiet_run + 1
        if quiet_run >= silence_chunks or len(recorded) >= max_phrase_chunks:
            return b"".join(recorded)


def list_microphones() -> list[str]:
    """Human-readable list of input devices (for troubleshooting)."""
    try:
        import sounddevice as sd

        lines = []
        default_in = sd.default.device[0]
        for index, device in enumerate(sd.query_devices()):
            if device["max_input_channels"] > 0:
                marker = " (default)" if index == default_in else ""
                lines.append(f"[{index}] {device['name']}{marker}")
        return lines or ["No input devices found."]
    except Exception as exc:
        return [f"Could not list microphones: {exc}"]


# --------------------------------------------------------------------------- #
# Offline speech recognition (faster-whisper, INT8 on the CPU)
# --------------------------------------------------------------------------- #

WHISPER_SAMPLE_RATE = 16000


def _have(module: str) -> bool:
    try:
        return importlib.util.find_spec(module) is not None
    except (ImportError, ValueError):
        return False


def pcm16_to_float32(pcm: bytes, rate: int = WHISPER_SAMPLE_RATE) -> Any:
    """Convert little-endian 16-bit mono PCM to the float32 16 kHz array Whisper expects."""
    import numpy as np

    audio = np.frombuffer(pcm[: len(pcm) - (len(pcm) % 2)], dtype=np.int16).astype(np.float32) / 32768.0
    if rate != WHISPER_SAMPLE_RATE and audio.size:
        target = max(1, int(audio.size * WHISPER_SAMPLE_RATE / rate))
        audio = np.interp(np.linspace(0, audio.size - 1, target), np.arange(audio.size), audio).astype(np.float32)
    return audio


class WhisperTranscriber:
    """Lazy, thread-safe wrapper around ``faster_whisper.WhisperModel``.

    * Loads on first use (about 1-3 s for ``base.en``) and can be released with ``unload()`` so an
      idle assistant does not hold ~300 MB of RAM.
    * INT8 quantisation + a capped thread count keep a 16 GB / no-GPU laptop responsive.
    """

    def __init__(
        self,
        models_dir: Path | None = None,
        model_name: str = "base.en",
        language: str = "en",
        cpu_threads: int | None = None,
    ) -> None:
        self.models_dir = Path(models_dir) if models_dir else None
        self.model_name = model_name
        self.language = None if language.lower() in {"", "auto"} else language.lower()
        self.cpu_threads = cpu_threads if cpu_threads is not None else max(2, min(4, (os.cpu_count() or 4) // 2))
        self._model: Any = None
        self._lock = threading.Lock()
        self._last_used = 0.0
        self._load_error: str | None = None

    @property
    def available(self) -> bool:
        return _have("faster_whisper") and _have("numpy")

    @property
    def unavailable_reason(self) -> str | None:
        if self.available:
            return self._load_error
        return "Offline speech recognition is not installed. Run setup_windows.bat again (it installs faster-whisper)."

    @property
    def loaded(self) -> bool:
        return self._model is not None

    def _load(self) -> Any:
        with self._lock:
            if self._model is None:
                from faster_whisper import WhisperModel

                root = str(self.models_dir / "whisper") if self.models_dir else None
                try:
                    self._model = WhisperModel(
                        self.model_name,
                        device="cpu",
                        compute_type="int8",
                        cpu_threads=self.cpu_threads,
                        download_root=root,
                    )
                    self._load_error = None
                except Exception as exc:
                    self._load_error = f"Could not load the Whisper model '{self.model_name}': {exc}"
                    raise RuntimeError(self._load_error) from exc
            return self._model

    def transcribe(self, pcm: bytes, rate: int = WHISPER_SAMPLE_RATE) -> str:
        if not pcm:
            return ""
        model = self._load()
        audio = pcm16_to_float32(pcm, rate)
        if audio.size < WHISPER_SAMPLE_RATE // 5:  # < 0.2 s is never a command
            return ""
        language = "en" if self.model_name.endswith(".en") else self.language
        with self._lock:  # CTranslate2 handles one request at a time on the CPU
            segments, _info = model.transcribe(
                audio,
                language=language,
                beam_size=1,
                vad_filter=True,
                vad_parameters={"min_silence_duration_ms": 300},
                condition_on_previous_text=False,
                without_timestamps=True,
            )
            text = " ".join(segment.text.strip() for segment in segments).strip()
        self._last_used = time.monotonic()
        return text

    def unload_if_idle(self, seconds: float = 300.0) -> bool:
        """Free the model after ``seconds`` without use. Returns True if it was released."""
        with self._lock:
            if self._model is not None and self._last_used and time.monotonic() - self._last_used > seconds:
                self._model = None
                return True
        return False


# --------------------------------------------------------------------------- #
# Natural text to speech (Kokoro / Piper) played through sounddevice
# --------------------------------------------------------------------------- #

KOKORO_MODEL_FILE = "kokoro-v1.0.int8.onnx"
KOKORO_VOICES_FILE = "voices-v1.0.bin"
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+|\n+")


def split_sentences(text: str, max_chars: int = 220) -> list[str]:
    """Split text into speakable chunks so playback can start after the first sentence."""
    chunks: list[str] = []
    for raw in _SENTENCE_SPLIT.split(text):
        sentence = raw.strip()
        while len(sentence) > max_chars:  # very long run-on: break at the last space before the limit
            cut = sentence.rfind(" ", 0, max_chars)
            cut = cut if cut > 40 else max_chars
            chunks.append(sentence[:cut].strip())
            sentence = sentence[cut:].strip()
        if sentence:
            chunks.append(sentence)
    return chunks


class NeuralSpeaker:
    """Local neural voice. ``available`` is False (and ``hint`` says why) until a model is installed."""

    def __init__(self, models_dir: Path, engine: str = "auto", voice: str = "af_heart", speed: float = 1.0) -> None:
        self.models_dir = Path(models_dir)
        self.requested = engine
        self.voice = voice
        self.speed = speed
        self.engine: str | None = None
        self.hint: str = ""
        self._synth: Callable[[str], tuple[Any, int]] | None = None
        self._load_lock = threading.Lock()
        self._play_lock = threading.Lock()
        self._generation = 0
        self._thread: threading.Thread | None = None
        self.error: str | None = None
        self.speaking = False
        self._pick_engine()

    # -- engine selection (cheap: checks files and packages only) -------------- #

    def _kokoro_files(self) -> tuple[Path, Path]:
        base = self.models_dir / "kokoro"
        return base / KOKORO_MODEL_FILE, base / KOKORO_VOICES_FILE

    def _piper_model(self) -> Path | None:
        folder = self.models_dir / "piper"
        wanted = os.environ.get("JARVIS_PIPER_VOICE", "").strip()
        if wanted and (folder / wanted).is_file():
            return folder / wanted
        found = sorted(folder.glob("*.onnx")) if folder.is_dir() else []
        return found[0] if found else None

    def _pick_engine(self) -> None:
        if not (_have("sounddevice") and _have("numpy")):
            self.hint = "Natural voice needs sounddevice and numpy (run setup_windows.bat)."
            return
        model, voices = self._kokoro_files()
        kokoro_ready = _have("kokoro_onnx") and model.is_file() and voices.is_file()
        piper_ready = _have("piper") and self._piper_model() is not None
        order = {"kokoro": ["kokoro"], "piper": ["piper"], "sapi": []}.get(self.requested, ["kokoro", "piper"])
        for name in order:
            if (name == "kokoro" and kokoro_ready) or (name == "piper" and piper_ready):
                self.engine = name
                return
        if self.requested == "sapi":
            self.hint = "Using the built-in Windows voice (JARVIS_TTS_ENGINE=sapi)."
        else:
            self.hint = "Natural voice is not installed yet. Run download_models.bat once to fetch the Kokoro voice (about 120 MB)."

    @property
    def available(self) -> bool:
        return self.engine is not None

    def describe(self) -> dict[str, Any]:
        return {"engine": self.engine or "sapi", "natural": self.available, "hint": self.hint, "error": self.error}

    # -- synthesis ------------------------------------------------------------- #

    def _load(self) -> Callable[[str], tuple[Any, int]]:
        with self._load_lock:
            if self._synth is not None:
                return self._synth
            import numpy as np

            if self.engine == "kokoro":
                from kokoro_onnx import Kokoro

                model, voices = self._kokoro_files()
                kokoro = Kokoro(str(model), str(voices))
                lang = "en-gb" if self.voice.startswith("b") else "en-us"

                def synth(text: str) -> tuple[Any, int]:
                    samples, rate = kokoro.create(text, voice=self.voice, speed=self.speed, lang=lang)
                    return samples, int(rate)

            else:
                from piper import PiperVoice

                model_path = self._piper_model()
                assert model_path is not None
                voice = PiperVoice.load(str(model_path), config_path=str(model_path) + ".json")

                def synth(text: str) -> tuple[Any, int]:
                    if hasattr(voice, "synthesize_stream_raw"):  # piper-tts 1.2.x
                        raw = b"".join(voice.synthesize_stream_raw(text))
                        return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0, int(voice.config.sample_rate)
                    parts, rate = [], 22050  # piper-tts 1.3+
                    for chunk in voice.synthesize(text):
                        parts.append(chunk.audio_float_array)
                        rate = int(chunk.sample_rate)
                    return (np.concatenate(parts) if parts else np.zeros(0, dtype=np.float32)), rate

            self._synth = synth
            return synth

    def speak(self, text: str, wait: bool = False) -> bool:
        if not self.available:
            return False
        sentences = split_sentences(text)
        if not sentences:
            return True
        with self._play_lock:
            self._generation += 1
            generation = self._generation
            self._halt_audio()
            worker = threading.Thread(target=self._run, args=(generation, sentences), daemon=True, name="hanzla-tts")
            self._thread = worker
            worker.start()
        if wait:
            worker.join()
        return True

    def _halt_audio(self) -> None:
        try:
            import sounddevice as sd

            sd.stop()
        except Exception:
            pass

    def stop(self) -> None:
        with self._play_lock:
            self._generation += 1
            self._halt_audio()
        self.speaking = False

    def _run(self, generation: int, sentences: list[str]) -> None:
        audio_q: "queue.Queue[tuple[Any, int] | None]" = queue.Queue(maxsize=2)

        def put(item: "tuple[Any, int] | None") -> None:
            while generation == self._generation:
                try:
                    audio_q.put(item, timeout=0.2)
                    return
                except queue.Full:
                    continue

        def produce() -> None:
            try:
                synth = self._load()
                for sentence in sentences:
                    if generation != self._generation:
                        return
                    samples, rate = synth(sentence)  # synthesise sentence n+1 while n is playing
                    put((samples, rate))
            except Exception as exc:  # model missing/corrupt, no numpy ... keep the app alive
                self.error = f"Natural voice failed: {exc}"
            finally:
                put(None)

        threading.Thread(target=produce, daemon=True, name="hanzla-tts-synth").start()
        try:
            import sounddevice as sd
        except Exception as exc:
            self.error = f"Audio output unavailable: {exc}"
            return
        self.speaking = True
        try:
            while generation == self._generation:
                try:
                    item = audio_q.get(timeout=0.2)
                except queue.Empty:
                    continue
                if item is None:
                    break
                samples, rate = item
                if len(samples) == 0:
                    continue
                sd.play(samples, rate)
                deadline = time.monotonic() + len(samples) / rate + 0.05
                while time.monotonic() < deadline:
                    if generation != self._generation:
                        sd.stop()
                        return
                    time.sleep(0.02)
        finally:
            if generation == self._generation:
                self.speaking = False


class Speaker:
    """Console-mode speaker (used by ``python -m jarvis`` voice loop)."""

    def __init__(self) -> None:
        self._engine = None
        self._error: str | None = None
        self._native = _speech_command("test") is not None

        if not self._native:
            try:
                import pyttsx3

                self._engine = pyttsx3.init()
                self._engine.setProperty("rate", 178)
            except Exception as exc:  # Audio engines fail differently by platform.
                self._error = str(exc)

    @property
    def available(self) -> bool:
        return self._native or self._engine is not None or (_neural_speaker is not None and _neural_speaker.available)

    @property
    def error(self) -> str | None:
        return self._error

    def say(self, text: str) -> None:
        print(text)
        if self._native or (_neural_speaker is not None and _neural_speaker.available):
            speak_text(text, wait=True)
        elif self._engine is not None:
            self._engine.say(text)
            self._engine.runAndWait()


# --------------------------------------------------------------------------- #
# Microphone listener (records with sounddevice, transcribes offline)
# --------------------------------------------------------------------------- #

class Listener:
    """Microphone + offline Whisper recognition.

    Set ``JARVIS_MIC_INDEX`` to pick a specific input device (see ``--list-mics``) and
    ``JARVIS_MIC_THRESHOLD`` to tune sensitivity (lower = more sensitive).
    ``level`` (0..1) is the live input loudness while recording; the dashboard orb can use it when the
    browser is not allowed to open the microphone itself.
    """

    def __init__(self, transcriber: WhisperTranscriber | None = None, allow_cloud: bool | None = None) -> None:
        from jarvis.config import env_flag

        self._sr = None
        self._recognizer = None
        self._backend: str | None = None
        self._device: int | None = None
        self._threshold: float | None = None
        self._error: str | None = None
        self._lock = threading.Lock()
        self._level = 0.0
        self.transcriber = transcriber if transcriber is not None else WhisperTranscriber()
        self.allow_cloud = (
            allow_cloud
            if allow_cloud is not None
            else env_flag("JARVIS_ALLOW_CLOUD_STT", False) and not env_flag("JARVIS_OFFLINE_ONLY", True)
        )

        try:  # Optional now: only needed for the pyaudio fallback or opt-in cloud recognition.
            import speech_recognition as sr

            self._sr = sr
            self._recognizer = sr.Recognizer()
        except Exception:
            self._sr = None

        raw_index = os.environ.get("JARVIS_MIC_INDEX", "").strip()
        self._device = int(raw_index) if raw_index.isdigit() else None
        raw_threshold = os.environ.get("JARVIS_MIC_THRESHOLD", "").strip()
        try:
            self._threshold = float(raw_threshold) if raw_threshold else None
        except ValueError:
            self._threshold = None

        problems: list[str] = []

        try:
            import sounddevice as sd

            sd.check_input_settings(device=self._device, channels=1, dtype="int16")
            self._backend = "sounddevice"
        except Exception as exc:
            problems.append(f"sounddevice: {exc}")

        if self._backend is None and self._sr is not None:
            try:
                self._sr.Microphone.get_pyaudio()
                self._backend = "pyaudio"
            except Exception as exc:
                problems.append(f"pyaudio: {exc}")

        if self._backend is None:
            hint = ""
            if platform.system() == "Windows":
                hint = (
                    " On Windows open Settings > Privacy & security > Microphone: turn on "
                    "'Microphone access' and 'Let desktop apps access your microphone', "
                    "and make sure a mic is set as the default input device."
                )
            self._error = "No working microphone found (" + "; ".join(problems) + ")." + hint

    def set_device(self, index: int | None) -> None:
        """Choose a different input device at runtime (None = system default)."""
        self._device = index

    @property
    def device(self) -> int | None:
        return self._device

    @property
    def available(self) -> bool:
        return self._backend is not None

    @property
    def backend(self) -> str | None:
        return self._backend

    @property
    def error(self) -> str | None:
        return self._error

    @property
    def level(self) -> float:
        return self._level

    @property
    def recognition(self) -> str:
        """Which recogniser will be used: 'whisper', 'google' (opt-in) or 'none'."""
        if self.transcriber.available:
            return "whisper"
        if self.allow_cloud and self._sr is not None:
            return "google"
        return "none"

    # -- recording ---------------------------------------------------------- #

    def _record_sounddevice(self, timeout: float, phrase_time_limit: float) -> tuple[bytes, int] | None:
        import sounddevice as sd

        rates = [16000]
        try:
            default_rate = int(sd.query_devices(self._device, "input")["default_samplerate"])
            if default_rate not in rates:
                rates.append(default_rate)
        except Exception:
            pass

        last_error: Exception | None = None
        for rate in rates:
            chunk_frames = max(1, int(rate * 0.05))
            try:
                with sd.RawInputStream(
                    samplerate=rate,
                    channels=1,
                    dtype="int16",
                    blocksize=chunk_frames,
                    device=self._device,
                ) as stream:
                    print("Listening...")

                    def read() -> bytes:
                        chunk = bytes(stream.read(chunk_frames)[0])
                        self._level = min(1.0, _rms(chunk) / 5000.0)
                        return chunk

                    data = capture_utterance(
                        read,
                        chunk_seconds=chunk_frames / rate,
                        timeout=timeout,
                        phrase_time_limit=phrase_time_limit,
                        threshold_override=self._threshold,
                    )
                self._level = 0.0
                return (data, rate) if data else None
            except Exception as exc:
                last_error = exc
        self._level = 0.0
        raise RuntimeError(f"Could not open the microphone: {last_error}")

    def _record_pyaudio(self, timeout: float, phrase_time_limit: float) -> tuple[bytes, int] | None:
        with self._sr.Microphone() as source:
            print("Listening...")
            self._recognizer.adjust_for_ambient_noise(source, duration=0.5)
            try:
                audio = self._recognizer.listen(source, timeout=timeout, phrase_time_limit=phrase_time_limit)
            except self._sr.WaitTimeoutError:
                return None
        return audio.get_raw_data(convert_rate=16000, convert_width=2), 16000

    def record(self, timeout: int = 5, phrase_time_limit: int = 10) -> tuple[bytes, int] | HeardSpeech:
        """Record one phrase. Returns (pcm16, rate) or a HeardSpeech describing why nothing was captured."""
        if not self.available:
            return HeardSpeech("", self._error or "Speech recognition is unavailable.")
        with self._lock:  # One recording at a time (the web UI can double-click).
            try:
                audio = (
                    self._record_sounddevice(timeout, phrase_time_limit)
                    if self._backend == "sounddevice"
                    else self._record_pyaudio(timeout, phrase_time_limit)
                )
            except Exception as exc:
                return HeardSpeech("", str(exc))
        if audio is None:
            return HeardSpeech("", NO_SPEECH)
        return audio

    def recognize(self, pcm: bytes, rate: int) -> HeardSpeech:
        if self.transcriber.available:
            try:
                text = self.transcriber.transcribe(pcm, rate)
            except Exception as exc:
                return HeardSpeech("", f"Offline speech recognition failed: {exc}")
            if not text:
                return HeardSpeech("", "I heard something but could not make out the words.")
            return HeardSpeech(text)
        if self.allow_cloud and self._sr is not None:
            try:
                audio = self._sr.AudioData(pcm, rate, 2)
                return HeardSpeech(self._recognizer.recognize_google(audio).strip())
            except self._sr.UnknownValueError:
                return HeardSpeech("", "I heard something but could not make out the words.")
            except self._sr.RequestError as exc:
                return HeardSpeech("", f"Speech service unreachable ({exc}).")
            except Exception as exc:
                return HeardSpeech("", str(exc))
        return HeardSpeech("", self.transcriber.unavailable_reason or "No speech recogniser is available.")

    def listen(self, timeout: int = 5, phrase_time_limit: int = 10) -> HeardSpeech:
        captured = self.record(timeout, phrase_time_limit)
        if isinstance(captured, HeardSpeech):
            return captured
        pcm, rate = captured
        return self.recognize(pcm, rate)


# --------------------------------------------------------------------------- #
# Wake word ("Hey Hanzla")
# --------------------------------------------------------------------------- #

WAKE_PREFIXES = {"hey", "hay", "hi", "ok", "okay", "a", "hello", "yo"}


def matches_wake_phrase(heard: str, phrase: str = "hey hanzla", cutoff: float = 0.62) -> bool:
    """Fuzzy check that tolerates how Whisper tends to spell an unusual name (Hansla, Hanza, Hansel...)."""
    words = re.findall(r"[a-z']+", heard.lower())
    target = phrase.lower().split()
    if not words or not target or len(words) > 5:
        return False
    name = target[-1]
    for index, word in enumerate(words):
        if difflib.SequenceMatcher(None, word, name).ratio() >= cutoff:
            if len(target) == 1 or index == 0 or words[index - 1] in WAKE_PREFIXES:
                return True
    joined, wanted = "".join(words), "".join(target)
    return difflib.SequenceMatcher(None, joined, wanted).ratio() >= cutoff + 0.1


class WakeWordService:
    """Background wake-word listener. Off until ``start()``; holds the mic only while running.

    Backend 1 - openWakeWord: used when ``<models>/wakeword/hey_hanzla.onnx`` exists (a custom model
    trained for the phrase) or, as a stand-in, the stock ``hey_jarvis`` model.
    Backend 2 - phrase spotting: a voice-activity gate sends short speech bursts to Whisper and fuzzy
    matches the text. Heavier than openWakeWord, but needs no trained model.
    """

    FRAME = 1280  # 80 ms at 16 kHz - the size openWakeWord is designed for

    def __init__(
        self,
        models_dir: Path,
        on_wake: Callable[[], None],
        transcriber: WhisperTranscriber | None = None,
        phrase: str = "hey hanzla",
        threshold: float = 0.5,
        device: Callable[[], int | None] = lambda: None,
        prefer: str = "auto",
    ) -> None:
        self.models_dir = Path(models_dir)
        self.on_wake = on_wake
        self.transcriber = transcriber
        self.phrase = phrase
        self.threshold = threshold
        self._device = device
        self.prefer = prefer
        self.backend: str | None = None
        self.error: str | None = None
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def status(self) -> dict[str, Any]:
        return {"running": self.running, "backend": self.backend, "phrase": self.phrase, "error": self.error}

    def start(self) -> bool:
        if self.running:
            return True
        if not (_have("sounddevice") and _have("numpy")):
            self.error = "Wake word needs sounddevice and numpy (run setup_windows.bat)."
            return False
        self._stop.clear()
        self.error = None
        self._thread = threading.Thread(target=self._run, daemon=True, name="hanzla-wake")
        self._thread.start()
        return True

    def stop(self) -> None:
        self._stop.set()
        thread = self._thread
        if thread is not None and thread is not threading.current_thread():
            thread.join(timeout=3)
        self._thread = None

    # -- backends --------------------------------------------------------------- #

    def _oww_model_path(self) -> Path | None:
        folder = self.models_dir / "wakeword"
        custom = folder / "hey_hanzla.onnx"
        if custom.is_file():
            return custom
        stock = folder / "hey_jarvis_v0.1.onnx"
        return stock if stock.is_file() else None

    def _make_backend(self) -> Callable[[Any], bool]:
        import numpy as np

        path = self._oww_model_path()
        if self.prefer != "phrase" and path is not None and _have("openwakeword"):
            from openwakeword.model import Model

            folder = self.models_dir / "wakeword"
            features = {
                key: str(folder / name)
                for key, name in (("melspec_model_path", "melspectrogram.onnx"), ("embedding_model_path", "embedding_model.onnx"))
                if (folder / name).is_file()
            }
            model = Model(wakeword_models=[str(path)], inference_framework="onnx", **features)
            last_fire = [0.0]
            self.backend = "openwakeword" + ("" if path.name == "hey_hanzla.onnx" else " (stock model)")

            def detect(frame: Any) -> bool:
                scores = model.predict(frame)
                if scores and max(scores.values()) >= self.threshold and time.monotonic() - last_fire[0] > 2.0:
                    last_fire[0] = time.monotonic()
                    model.reset()
                    return True
                return False

            return detect

        if self.transcriber is None or not self.transcriber.available:
            raise RuntimeError(
                "No wake-word engine is ready. Install faster-whisper (setup_windows.bat) or place a "
                "hey_hanzla.onnx model in the wakeword models folder."
            )
        self.backend = "whisper phrase spotting"
        state: dict[str, Any] = {"buf": [], "quiet": 0, "speech": 0, "floor": 300.0, "last": 0.0}

        def detect(frame: Any) -> bool:
            level = float(np.sqrt(np.mean(frame.astype(np.float32) ** 2)))
            loud = level > max(250.0, state["floor"] * 2.5)
            if not loud:
                state["floor"] = 0.95 * state["floor"] + 0.05 * level
            if loud:
                state["buf"].append(frame.copy())
                state["speech"] += 1
                state["quiet"] = 0
            elif state["buf"]:
                state["quiet"] += 1
                state["buf"].append(frame.copy())
            if len(state["buf"]) > 45:  # ~3.6 s of continuous noise is not a wake phrase
                state.update(buf=[], quiet=0, speech=0)
                return False
            if state["buf"] and state["quiet"] >= 6:  # ~0.5 s of silence ends the burst
                burst, speech = state["buf"], state["speech"]
                state.update(buf=[], quiet=0, speech=0)
                if 4 <= speech <= 40 and time.monotonic() - state["last"] > 1.2:
                    state["last"] = time.monotonic()
                    pcm = np.concatenate(burst).astype(np.int16).tobytes()
                    try:
                        return matches_wake_phrase(self.transcriber.transcribe(pcm, WHISPER_SAMPLE_RATE), self.phrase)
                    except Exception as exc:
                        self.error = str(exc)
            return False

        return detect

    def _run(self) -> None:
        try:
            detect = self._make_backend()
        except Exception as exc:
            self.error = str(exc)
            return
        import sounddevice as sd

        while not self._stop.is_set():
            woke = False
            try:
                with sd.InputStream(
                    samplerate=WHISPER_SAMPLE_RATE, channels=1, dtype="int16", blocksize=self.FRAME, device=self._device()
                ) as stream:
                    self.error = None
                    while not self._stop.is_set():
                        data, _overflow = stream.read(self.FRAME)
                        if detect(data[:, 0]):
                            woke = True
                            break
            except Exception as exc:  # unplugged mic, driver hiccup: retry quietly
                self.error = f"Wake-word microphone problem: {exc}"
                self._stop.wait(3.0)
                continue
            if woke:  # the mic stream is closed here, so the voice session can record cleanly
                try:
                    self.on_wake()
                except Exception as exc:
                    self.error = f"Wake action failed: {exc}"


def run_mic_test() -> None:
    """Interactive check used by `python -m jarvis --test-mic`."""
    print("Input devices:")
    for line in list_microphones():
        print(f"  {line}")
    listener = Listener()
    if not listener.available:
        print(f"\nMicrophone NOT available:\n  {listener.error}")
        return
    print(f"\nMicrophone backend: {listener.backend}   recogniser: {listener.recognition}")
    if listener.recognition == "none":
        print(listener.transcriber.unavailable_reason)
        return
    print("Say something after 'Listening...' (you have 6 seconds). The first run loads the Whisper model.")
    heard = listener.listen(timeout=6, phrase_time_limit=8)
    if heard.text:
        print(f"Heard: {heard.text}")
        print("Speaking it back...")
        speak_text(f"I heard you say: {heard.text}", wait=True)
    elif heard.error == NO_SPEECH:
        print("No speech detected. Speak louder or closer to the mic, set a lower")
        print("JARVIS_MIC_THRESHOLD (e.g. 80) in .env, or pick another device with JARVIS_MIC_INDEX.")
    else:
        print(f"Problem: {heard.error}")
