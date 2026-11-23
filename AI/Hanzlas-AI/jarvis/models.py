"""One-time downloads of the local AI models (Whisper, Kokoro voice, wake word).

Run ``python -m jarvis.models`` (or ``download_models.bat``). After that everything works offline.
Only HTTPS downloads from the hosts below are allowed, and files are written to a temp name first
so a dropped connection never leaves a half-downloaded model that looks complete.
"""

from __future__ import annotations

import os
import urllib.error
from pathlib import Path
import sys
import urllib.parse
import urllib.request
from typing import Callable

from jarvis.voice import KOKORO_MODEL_FILE, KOKORO_VOICES_FILE

ALLOWED_HOSTS = {"github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"}
KOKORO_BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
KOKORO_URLS = {
    KOKORO_MODEL_FILE: KOKORO_BASE + KOKORO_MODEL_FILE,  # ~92 MB, INT8 quantised
    KOKORO_VOICES_FILE: KOKORO_BASE + KOKORO_VOICES_FILE,  # ~28 MB
}
WAKE_BASE = "https://github.com/dscripka/openWakeWord/releases/download/v0.5.1/"
WAKE_FILES = ("hey_jarvis_v0.1.onnx", "embedding_model.onnx", "melspectrogram.onnx")

Progress = Callable[[str], None]


class _HostCheck(urllib.request.HTTPRedirectHandler):
    """Refuse redirects that leave the allow-listed hosts (or downgrade to http)."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[no-untyped-def]
        parts = urllib.parse.urlparse(newurl)
        if parts.scheme != "https" or (parts.hostname or "") not in ALLOWED_HOSTS:
            raise urllib.error.URLError(f"Blocked redirect to {parts.hostname}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download_file(url: str, dest: Path, say: Progress = print) -> Path:
    parts = urllib.parse.urlparse(url)
    if parts.scheme != "https" or (parts.hostname or "") not in ALLOWED_HOSTS:
        raise ValueError(f"Refusing to download from {url}")
    if dest.is_file() and dest.stat().st_size > 0:
        say(f"  already have {dest.name}")
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    opener = urllib.request.build_opener(_HostCheck)
    say(f"  downloading {dest.name} ...")
    with opener.open(url, timeout=60) as response, tmp.open("wb") as out:
        total = int(response.headers.get("Content-Length") or 0)
        done, last_pct = 0, -10
        while chunk := response.read(1 << 20):
            out.write(chunk)
            done += len(chunk)
            if total and done * 100 // total >= last_pct + 10:
                last_pct = done * 100 // total
                say(f"    {last_pct}%")
    os.replace(tmp, dest)
    return dest


def download_kokoro(models_dir: Path, say: Progress = print) -> None:
    for name, url in KOKORO_URLS.items():
        download_file(url, models_dir / "kokoro" / name, say)


def download_wake_word(models_dir: Path, say: Progress = print) -> None:
    folder = models_dir / "wakeword"
    for name in WAKE_FILES:
        download_file(WAKE_BASE + name, folder / name, say)


def download_whisper(models_dir: Path, model_name: str, say: Progress = print) -> None:
    from faster_whisper.utils import download_model

    say(f"  fetching Whisper model {model_name} (first time only) ...")
    download_model(model_name, cache_dir=str(models_dir / "whisper"))


def main(argv: list[str] | None = None) -> int:
    from jarvis.config import configure_console, load_config

    configure_console()
    args = set(argv if argv is not None else sys.argv[1:])
    config = load_config()
    models_dir = config.models_dir or (config.data_dir / "models")
    everything = not args or "--all" in args
    print(f"Models folder: {models_dir}")
    failures = 0
    steps: list[tuple[str, bool, Callable[[], None]]] = [
        ("Speech recognition (Whisper)", everything or "--whisper" in args, lambda: download_whisper(models_dir, config.whisper_model)),
        ("Natural voice (Kokoro)", everything or "--voice" in args, lambda: download_kokoro(models_dir)),
        ("Wake word (openWakeWord)", "--wake" in args or "--all" in args, lambda: download_wake_word(models_dir)),
    ]
    for label, wanted, action in steps:
        if not wanted:
            continue
        print(f"\n{label}")
        try:
            action()
            print("  done.")
        except Exception as exc:
            failures += 1
            print(f"  FAILED: {exc}")
    print("\nAll set - Hanzla's AI can now run these offline." if not failures else f"\n{failures} download(s) failed; run this again when you are online.")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
