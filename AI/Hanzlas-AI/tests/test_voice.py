from __future__ import annotations

from array import array
from unittest.mock import MagicMock, patch

from jarvis import voice


def _chunk(level: int, samples: int = 800) -> bytes:
    return array("h", [level] * samples).tobytes()


def _stream(levels: list[int]):
    iterator = iter(levels)
    return lambda: _chunk(next(iterator, 0))


class TestCaptureUtterance:
    def test_silence_returns_empty(self) -> None:
        data = voice.capture_utterance(
            _stream([10] * 200), chunk_seconds=0.05, timeout=1.0, calibrate_seconds=0.1
        )
        assert data == b""

    def test_records_phrase_then_stops_on_silence(self) -> None:
        # 2 calibration chunks, quiet, speech, then trailing silence.
        levels = [10, 10] + [10] * 6 + [3000] * 10 + [10] * 40
        data = voice.capture_utterance(
            _stream(levels), chunk_seconds=0.05, timeout=2.0, calibrate_seconds=0.1
        )
        assert data
        samples = array("h")
        samples.frombytes(data)
        loud = sum(1 for s in samples if s == 3000)
        assert loud == 10 * 800  # every loud chunk captured
        assert len(data) < len(b"".join(_chunk(0) for _ in range(60)))  # stopped early

    def test_phrase_time_limit(self) -> None:
        levels = [10, 10] + [3000] * 500
        data = voice.capture_utterance(
            _stream(levels), chunk_seconds=0.05, timeout=2.0, phrase_time_limit=1.0, calibrate_seconds=0.1
        )
        assert len(data) == 20 * 800 * 2  # 1 s / 0.05 s chunks

    def test_threshold_override(self) -> None:
        levels = [10, 10] + [300] * 10 + [10] * 40
        quiet = voice.capture_utterance(
            _stream(levels), chunk_seconds=0.05, timeout=0.5, calibrate_seconds=0.1,
            threshold_override=1000,
        )
        assert quiet == b""


class TestSpeakText:
    def test_windows_uses_powershell_with_env_text(self) -> None:
        with patch("jarvis.voice.platform.system", return_value="Windows"), patch(
            "jarvis.voice.subprocess.Popen"
        ) as popen:
            popen.return_value = MagicMock(poll=lambda: 0)
            assert voice.speak_text("Hello `world`; rm -rf /") is True
        argv = popen.call_args[0][0]
        env = popen.call_args[1]["env"]
        assert argv[0] == "powershell"
        assert "rm -rf" not in " ".join(argv)  # text never spliced into the command
        assert env["JARVIS_SPEAK_TEXT"] == "Hello world; rm -rf /"

    def test_empty_text_is_noop(self) -> None:
        with patch("jarvis.voice.subprocess.Popen") as popen:
            assert voice.speak_text("  ") is True
        popen.assert_not_called()

    def test_no_voice_returns_false(self) -> None:
        with patch("jarvis.voice.platform.system", return_value="Linux"), patch(
            "jarvis.voice.shutil.which", return_value=None
        ):
            assert voice.speak_text("hi") is False


class TestListenerWithoutDevices:
    def test_reports_helpful_error(self) -> None:
        fake_sd = MagicMock()
        fake_sd.check_input_settings.side_effect = RuntimeError("no device")
        fake_sr = MagicMock()
        fake_sr.Microphone.get_pyaudio.side_effect = ImportError("no pyaudio")
        with patch.dict("sys.modules", {"sounddevice": fake_sd, "speech_recognition": fake_sr}), patch(
            "jarvis.voice.platform.system", return_value="Windows"
        ):
            listener = voice.Listener()
        assert not listener.available
        assert "Privacy & security" in listener.error
        assert voice.HeardSpeech("", listener.error).error
