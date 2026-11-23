from dataclasses import dataclass
from pathlib import Path
import os
import sys

PROJECT_ROOT = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Config:
    data_dir: Path
    database_path: Path
    openai_api_key: str | None
    openai_model: str
    ollama_url: str
    ollama_model: str
    # --- v5 additions (all optional, so older call sites keep working) ---
    models_dir: Path | None = None  # where Whisper / Kokoro / Piper / wake-word files live
    offline_only: bool = True  # True = never use OpenAI or Google speech, even if configured
    whisper_model: str = "base.en"  # base.en (fast) or small.en (more accurate); INT8 on CPU
    whisper_language: str = "en"
    tts_engine: str = "auto"  # auto | kokoro | piper | sapi
    tts_voice: str = "af_heart"  # Kokoro voice id
    wake_word_enabled: bool = False
    wake_word_phrase: str = "hey hanzla"
    wake_word_threshold: float = 0.5
    vision_model: str = ""  # empty = auto-detect an installed vision model (moondream, llama3.2-vision...)
    allow_cloud_stt: bool = False


def env_flag(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def env_float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, "").strip())
    except ValueError:
        return default


def configure_console() -> None:
    """Make printing safe on Windows consoles (cp1252 would crash on some characters)."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is not None:
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except (OSError, ValueError):
                pass


def load_dotenv() -> None:
    """Load KEY=VALUE pairs from a .env file without overriding real environment variables.

    Looks in the current directory first, then in the project folder.
    """
    seen: set[Path] = set()
    for folder in (Path.cwd(), PROJECT_ROOT):
        env_file = (folder / ".env").resolve()
        if env_file in seen or not env_file.is_file():
            continue
        seen.add(env_file)
        for raw_line in env_file.read_text(encoding="utf-8-sig").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.removeprefix("export ").strip()
            value = value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            if key and value and key not in os.environ:
                os.environ[key] = value


def load_config() -> Config:
    load_dotenv()
    data_dir = Path(os.environ.get("JARVIS_DATA_DIR", ".jarvis_data")).resolve()
    offline_only = env_flag("JARVIS_OFFLINE_ONLY", True)
    openai_key = os.environ.get("OPENAI_API_KEY") or None
    return Config(
        data_dir=data_dir,
        database_path=data_dir / "memory.sqlite3",
        openai_api_key=None if offline_only else openai_key,
        openai_model=os.environ.get("JARVIS_OPENAI_MODEL", "gpt-4.1-mini"),
        ollama_url=os.environ.get("JARVIS_OLLAMA_URL", "http://127.0.0.1:11434"),
        ollama_model=os.environ.get("JARVIS_OLLAMA_MODEL", "llama3.2"),
        models_dir=Path(os.environ.get("JARVIS_MODELS_DIR", str(data_dir / "models"))).resolve(),
        offline_only=offline_only,
        whisper_model=os.environ.get("JARVIS_WHISPER_MODEL", "base.en").strip() or "base.en",
        whisper_language=os.environ.get("JARVIS_WHISPER_LANGUAGE", "en").strip() or "en",
        tts_engine=os.environ.get("JARVIS_TTS_ENGINE", "auto").strip().lower() or "auto",
        tts_voice=os.environ.get("JARVIS_TTS_VOICE", "af_heart").strip() or "af_heart",
        wake_word_enabled=env_flag("JARVIS_WAKE_WORD", False),
        wake_word_phrase=os.environ.get("JARVIS_WAKE_PHRASE", "hey hanzla").strip().lower() or "hey hanzla",
        wake_word_threshold=env_float("JARVIS_WAKE_THRESHOLD", 0.5),
        vision_model=os.environ.get("JARVIS_VISION_MODEL", "").strip(),
        allow_cloud_stt=env_flag("JARVIS_ALLOW_CLOUD_STT", False) and not offline_only,
    )
