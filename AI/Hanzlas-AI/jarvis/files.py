"""File assistant restricted to a configurable list of permitted folders."""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import time
from typing import Callable

TEXT_SUFFIXES = {
    ".txt", ".md", ".py", ".js", ".ts", ".json", ".csv", ".log", ".html", ".css", ".xml",
    ".yml", ".yaml", ".ini", ".cfg", ".toml", ".bat", ".ps1", ".sql", ".java", ".c", ".cpp",
    ".h", ".cs", ".rtf", ".tex",
}
# Files that commonly hold secrets: never read, listed or summarised for the AI.
SENSITIVE_NAMES = {".env", "id_rsa", "id_ed25519", "known_hosts", "credentials.json", "token.json"}
SENSITIVE_SUFFIXES = {".kdbx", ".pem", ".key", ".pfx", ".p12", ".ppk", ".keystore"}
SENSITIVE_WORDS = ("password", "passwd", "secret", "apikey", "api_key", "private_key")
SKIP_DIRS = {"node_modules", ".git", "__pycache__", ".venv", "venv", "$recycle.bin", "appdata", "windows",
             "system volume information", "$windows.~bt", "winsxs", "programdata"}
# In full-access mode these folders can be opened/read but never modified by the assistant.
PROTECTED_WRITE = ("windows", "program files", "program files (x86)", "programdata", "$recycle.bin")

CATEGORIES = {
    "Images": {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp", ".svg", ".heic"},
    "Documents": {".pdf", ".doc", ".docx", ".txt", ".rtf", ".odt", ".md"},
    "Spreadsheets": {".xls", ".xlsx", ".csv", ".ods"},
    "Presentations": {".ppt", ".pptx", ".odp"},
    "Archives": {".zip", ".rar", ".7z", ".tar", ".gz"},
    "Audio": {".mp3", ".wav", ".flac", ".m4a", ".ogg"},
    "Video": {".mp4", ".mkv", ".avi", ".mov", ".wmv"},
    "Installers": {".exe", ".msi"},
    "Code": {".py", ".js", ".ts", ".html", ".css", ".java", ".c", ".cpp", ".cs"},
}

MAX_READ_BYTES = 2_000_000


class FileAccessError(Exception):
    """Raised when a path is outside the permitted folders or is sensitive."""


def default_permitted() -> list[str]:
    home = Path.home()
    return [str(home / name) for name in ("Documents", "Downloads", "Desktop") if (home / name).is_dir()]


def is_sensitive(path: Path) -> bool:
    name = path.name.lower()
    if name in SENSITIVE_NAMES or path.suffix.lower() in SENSITIVE_SUFFIXES:
        return True
    return any(word in name for word in SENSITIVE_WORDS)


def system_drives() -> list[Path]:
    """Fixed drives to search in full-access mode (C:\\, D:\\ ... on Windows, / elsewhere)."""
    if platform.system() == "Windows":
        import string

        return [Path(f"{letter}:\\") for letter in string.ascii_uppercase if Path(f"{letter}:\\").exists()]
    return [Path("/")]


class FileManager:
    def __init__(self, get_dirs: Callable[[], list[str]], trash_dir: Path, full_access: Callable[[], bool] | None = None) -> None:
        self._get_dirs = get_dirs
        self.trash_dir = trash_dir
        self._full_access = full_access or (lambda: False)

    @property
    def full_access(self) -> bool:
        return bool(self._full_access())

    def search_roots(self) -> list[Path]:
        """Where searches start. Full access: your user folders first, then every drive."""
        roots = list(self.permitted_dirs())
        if self.full_access:
            home = Path.home()
            for name in ("Desktop", "Documents", "Downloads", "Pictures", "Music", "Videos", "OneDrive"):
                if (home / name).is_dir() and (home / name) not in roots:
                    roots.append(home / name)
            if home not in roots:
                roots.append(home)
            for drive in system_drives():
                if drive not in roots:
                    roots.append(drive)
        return roots

    # -- permissions -------------------------------------------------------- #

    def permitted_dirs(self) -> list[Path]:
        result = []
        for raw in self._get_dirs():
            try:
                path = Path(os.path.expandvars(raw)).expanduser().resolve()
            except OSError:
                continue
            if path.is_dir():
                result.append(path)
        return result

    def check_write(self, raw: str | Path, must_exist: bool = True) -> Path:
        """Like check(), but refuses Windows/Program Files style system folders for changes."""
        resolved = self.check(raw, must_exist)
        if self.full_access and not any(resolved == b or b in resolved.parents for b in self.permitted_dirs()):
            parts = {part.lower() for part in resolved.parts}
            if parts & set(PROTECTED_WRITE):
                raise FileAccessError("That is a protected system folder; I will not change files there.")
        return resolved

    def check(self, raw: str | Path, must_exist: bool = True) -> Path:
        """Resolve ``raw`` and make sure it lives inside a permitted folder (or any folder in full-access mode)."""
        path = Path(os.path.expandvars(str(raw))).expanduser()
        if not path.is_absolute():
            for base in self.permitted_dirs():
                candidate = base / path
                if candidate.exists():
                    path = candidate
                    break
            else:
                dirs = self.permitted_dirs()
                path = (dirs[0] / path) if dirs else path
        try:
            resolved = path.resolve()
        except OSError as exc:
            raise FileAccessError(f"Invalid path: {exc}") from exc
        if not self.full_access and not any(resolved == base or base in resolved.parents for base in self.permitted_dirs()):
            raise FileAccessError(
                f"{resolved} is outside your permitted folders. Add its folder in Settings > Permitted folders."
            )
        if must_exist and not resolved.exists():
            raise FileAccessError(f"Not found: {resolved}")
        return resolved

    # -- searching ---------------------------------------------------------- #

    def search(self, query: str, limit: int = 40, max_seconds: float = 6.0, folders_only: bool = False) -> list[dict]:
        needle = query.lower().strip()
        if not needle:
            return []
        terms = needle.split()
        deadline = time.monotonic() + max_seconds
        results: list[dict] = []
        for base in self.search_roots():
            for root, dirs, files in os.walk(base):
                dirs[:] = [d for d in dirs if d.lower() not in SKIP_DIRS and not d.startswith(".")]
                entries = [(d, True) for d in dirs] + ([] if folders_only else [(f, False) for f in files])
                for name, is_dir in entries:
                    lowered = name.lower()
                    if all(term in lowered for term in terms):
                        full = Path(root) / name
                        if is_sensitive(full):
                            continue
                        try:
                            stat = full.stat()
                        except OSError:
                            continue
                        results.append(
                            {
                                "name": name,
                                "path": str(full),
                                "folder": is_dir,
                                "size": 0 if is_dir else stat.st_size,
                                "modified": int(stat.st_mtime),
                            }
                        )
                        if len(results) >= limit:
                            return results
                if time.monotonic() > deadline:
                    return results
        return results

    def find_best(self, query: str, prefer_folder: bool | None = None, max_seconds: float = 5.0) -> tuple[dict | None, list[dict]]:
        """Pick the most likely match for 'open <name>' plus a few alternatives.

        Ranking: exact name > exact name without extension > name starts with > shorter name,
        then most recently modified. ``prefer_folder`` True/False limits to folders/files.
        """
        hits = self.search(query, limit=60, max_seconds=max_seconds)
        if prefer_folder is not None:
            hits = [h for h in hits if h["folder"] == prefer_folder]
        if not hits:
            return None, []
        needle = query.lower().strip()

        def score(hit: dict) -> tuple:
            name = hit["name"].lower()
            stem = Path(hit["name"]).stem.lower()
            rank = 0 if name == needle else 1 if stem == needle else 2 if name.startswith(needle) else 3
            return (rank, len(name), -hit["modified"])

        hits.sort(key=score)
        return hits[0], hits[1:5]

    def list_dir(self, raw: str) -> list[dict]:
        path = self.check(raw)
        if not path.is_dir():
            raise FileAccessError(f"Not a folder: {path}")
        items = []
        for entry in sorted(path.iterdir(), key=lambda e: (not e.is_dir(), e.name.lower())):
            if entry.name.startswith(".") or is_sensitive(entry):
                continue
            try:
                stat = entry.stat()
            except OSError:
                continue
            items.append(
                {
                    "name": entry.name,
                    "path": str(entry),
                    "folder": entry.is_dir(),
                    "size": 0 if entry.is_dir() else stat.st_size,
                    "modified": int(stat.st_mtime),
                }
            )
        return items[:500]

    # -- reading ------------------------------------------------------------ #

    def read_text(self, raw: str, max_chars: int = 12000) -> str:
        path = self.check(raw)
        if path.is_dir():
            raise FileAccessError("That is a folder, not a file.")
        if is_sensitive(path):
            raise FileAccessError("That file looks like it contains secrets, so I will not read it.")
        suffix = path.suffix.lower()
        if suffix == ".docx":
            text = _read_docx(path)
        elif suffix == ".pdf":
            text = _read_pdf(path)
        elif suffix in TEXT_SUFFIXES or suffix == "":
            if path.stat().st_size > MAX_READ_BYTES:
                raise FileAccessError("That file is larger than 2 MB; open it directly instead.")
            text = path.read_text(encoding="utf-8", errors="replace")
        else:
            raise FileAccessError(f"I cannot read {suffix or 'this'} files yet (supported: text, code, .docx, .pdf).")
        return text[:max_chars]

    # -- creating ----------------------------------------------------------- #

    def create_folder(self, raw: str) -> Path:
        path = self.check_write(raw, must_exist=False)
        path.mkdir(parents=True, exist_ok=True)
        return path

    def create_text_file(self, raw: str, content: str, overwrite: bool = False) -> Path:
        path = self.check_write(raw, must_exist=False)
        if path.exists() and not overwrite:
            raise FileExistsError(str(path))
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def rename(self, raw: str, new_name: str) -> Path:
        path = self.check_write(raw)
        if any(sep in new_name for sep in ("/", "\\")) or not new_name.strip():
            raise FileAccessError("Give just a new file name, not a path.")
        target = path.with_name(new_name.strip())
        if target.exists():
            raise FileExistsError(str(target))
        self.check_write(target, must_exist=False)
        path.rename(target)
        return target

    def move_to_trash(self, raw: str) -> Path:
        """'Delete' = move into the assistant's own trash folder, so it is recoverable."""
        path = self.check_write(raw)
        self.trash_dir.mkdir(parents=True, exist_ok=True)
        target = self.trash_dir / f"{int(time.time())}_{path.name}"
        shutil.move(str(path), str(target))
        return target

    def open(self, raw: str) -> None:
        path = self.check(raw)
        if platform.system() == "Windows":
            os.startfile(str(path))  # type: ignore[attr-defined]
        else:
            import subprocess

            subprocess.Popen(["open" if platform.system() == "Darwin" else "xdg-open", str(path)])

    # -- organise & duplicates --------------------------------------------- #

    def plan_organize(self, raw: str) -> list[tuple[Path, Path]]:
        """Plan (not perform) moving loose files in a folder into category sub-folders."""
        folder = self.check_write(raw)
        if not folder.is_dir():
            raise FileAccessError("Pick a folder to organise.")
        moves: list[tuple[Path, Path]] = []
        for entry in folder.iterdir():
            if not entry.is_file() or entry.name.startswith(".") or is_sensitive(entry):
                continue
            suffix = entry.suffix.lower()
            category = next((name for name, suffixes in CATEGORIES.items() if suffix in suffixes), "Other")
            moves.append((entry, folder / category / entry.name))
        return moves

    def apply_organize(self, moves: list[tuple[str, str]]) -> int:
        done = 0
        for src_raw, dst_raw in moves:
            src, dst = self.check_write(src_raw), self.check_write(dst_raw, must_exist=False)
            dst.parent.mkdir(parents=True, exist_ok=True)
            candidate, counter = dst, 1
            while candidate.exists():  # never overwrite
                candidate = dst.with_name(f"{dst.stem} ({counter}){dst.suffix}")
                counter += 1
            shutil.move(str(src), str(candidate))
            done += 1
        return done

    def find_duplicates(self, raw: str, max_files: int = 5000) -> list[list[str]]:
        folder = self.check(raw)
        by_size: dict[int, list[Path]] = {}
        count = 0
        for root, dirs, files in os.walk(folder):
            dirs[:] = [d for d in dirs if d.lower() not in SKIP_DIRS and not d.startswith(".")]
            for name in files:
                path = Path(root) / name
                try:
                    size = path.stat().st_size
                except OSError:
                    continue
                if size == 0 or is_sensitive(path):
                    continue
                by_size.setdefault(size, []).append(path)
                count += 1
                if count >= max_files:
                    break
        groups: dict[str, list[str]] = {}
        for same_size in by_size.values():
            if len(same_size) < 2:
                continue
            for path in same_size:
                digest = hashlib.sha256()
                try:
                    with open(path, "rb") as handle:
                        for block in iter(lambda: handle.read(1 << 20), b""):
                            digest.update(block)
                except OSError:
                    continue
                groups.setdefault(digest.hexdigest(), []).append(str(path))
        return [paths for paths in groups.values() if len(paths) > 1]


def _read_docx(path: Path) -> str:
    import re
    import zipfile

    try:
        with zipfile.ZipFile(path) as archive:
            xml = archive.read("word/document.xml").decode("utf-8", errors="replace")
    except (OSError, KeyError, zipfile.BadZipFile) as exc:
        raise FileAccessError(f"Could not read that Word file: {exc}") from exc
    xml = xml.replace("</w:p>", "\n")
    return re.sub(r"<[^>]+>", "", xml)


def _read_pdf(path: Path) -> str:
    try:
        from pypdf import PdfReader  # optional dependency
    except ImportError as exc:
        raise FileAccessError("Reading PDFs needs the optional package: pip install pypdf") from exc
    try:
        reader = PdfReader(str(path))
        return "\n".join((page.extract_text() or "") for page in reader.pages[:40])
    except Exception as exc:
        raise FileAccessError(f"Could not read that PDF: {exc}") from exc


def full_access_from_preference(raw: str | None) -> bool:
    """Full PC access is ON by default; only an explicit 0/false/off turns it off."""
    if raw is None or str(raw).strip() == "":
        return True
    return str(raw).lower() in {"1", "true", "yes", "on"}


def dirs_from_preference(raw: str | None) -> list[str]:
    if raw:
        try:
            value = json.loads(raw)
            if isinstance(value, list):
                return [str(item) for item in value]
        except json.JSONDecodeError:
            pass
    return default_permitted()
