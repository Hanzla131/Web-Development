from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import urllib.parse
import webbrowser


@dataclass(frozen=True)
class Capability:
    command: str
    description: str
    examples: tuple[str, ...]


CAPABILITIES: tuple[Capability, ...] = (
    Capability(
        "capabilities",
        "List the system tasks Jarvis knows how to perform.",
        ("capabilities", "what can you do"),
    ),
    Capability(
        "apps",
        "List installed applications (Start menu on Windows, /Applications on macOS).",
        ("apps", "list apps"),
    ),
    Capability(
        "open app <name>",
        "Open an application by name (Windows, macOS or Linux).",
        ("open app Notepad", "launch calculator"),
    ),
    Capability(
        "open folder <path>",
        "Open a folder in File Explorer / Finder.",
        ("open folder .", "open folder downloads"),
    ),
    Capability(
        "search web for <query>",
        "Open the default browser with a web search.",
        ("search web for weather in Mumbai", "google Python speech recognition"),
    ),
    Capability(
        "time",
        "Show the current date and time.",
        ("time", "what time is it"),
    ),
    Capability(
        "battery",
        "Show battery status when available.",
        ("battery", "battery status"),
    ),
    Capability(
        "files",
        "List files in the current workspace directory.",
        ("files", "list files"),
    ),
)


def capabilities() -> str:
    lines = ["System tasks I can perform:"]
    for capability in CAPABILITIES:
        example = capability.examples[0]
        lines.append(f"  {capability.command}: {capability.description} Example: `{example}`")
    return "\n".join(lines)


def _is_windows() -> bool:
    return platform.system() == "Windows"


def _hidden_window_flags() -> int:
    """Stop a console window from flashing when we shell out on Windows."""
    return getattr(subprocess, "CREATE_NO_WINDOW", 0) if _is_windows() else 0


# Friendly names -> something Windows can launch directly (exe name, App Paths
# entry or URI). Anything not listed here falls back to a Start-menu lookup.
WINDOWS_APP_ALIASES: dict[str, str] = {
    "calculator": "calc.exe",
    "calc": "calc.exe",
    "notepad": "notepad.exe",
    "paint": "mspaint.exe",
    "mspaint": "mspaint.exe",
    "wordpad": "write.exe",
    "command prompt": "cmd.exe",
    "cmd": "cmd.exe",
    "terminal": "wt.exe",
    "windows terminal": "wt.exe",
    "powershell": "powershell.exe",
    "task manager": "taskmgr.exe",
    "file explorer": "explorer.exe",
    "explorer": "explorer.exe",
    "control panel": "control.exe",
    "snipping tool": "snippingtool.exe",
    "settings": "ms-settings:",
    "camera": "microsoft.windows.camera:",
    "calendar": "outlookcal:",
    "mail": "outlookmail:",
    "store": "ms-windows-store:",
    "microsoft store": "ms-windows-store:",
    "clock": "ms-clock:",
    "maps": "bingmaps:",
    "edge": "msedge",
    "microsoft edge": "msedge",
    "chrome": "chrome",
    "google chrome": "chrome",
    "firefox": "firefox",
    "brave": "brave",
    "word": "winword",
    "microsoft word": "winword",
    "excel": "excel",
    "microsoft excel": "excel",
    "powerpoint": "powerpnt",
    "microsoft powerpoint": "powerpnt",
    "outlook": "outlook",
    "vscode": "code",
    "vs code": "code",
    "visual studio code": "code",
}


def _windows_start_apps() -> dict[str, str]:
    """Return {display name: AppID} for everything in the Start menu (desktop + Store apps)."""
    try:
        result = subprocess.run(
            [
                "powershell",
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "[Console]::OutputEncoding=[Text.Encoding]::UTF8; "
                "Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress",
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=25,
            check=False,
            creationflags=_hidden_window_flags(),
        )
        data = json.loads(result.stdout) if result.stdout.strip() else []
    except (OSError, subprocess.SubprocessError, ValueError):
        data = []

    if isinstance(data, dict):  # PowerShell emits a bare object for a single result.
        data = [data]
    apps: dict[str, str] = {}
    for item in data:
        name = str(item.get("Name") or "").strip()
        app_id = str(item.get("AppID") or "").strip()
        if name and app_id:
            apps.setdefault(name, app_id)
    return apps


def _windows_start_menu_shortcuts() -> dict[str, str]:
    """Fallback when PowerShell is unavailable: scan Start-menu .lnk files."""
    roots = [
        Path(os.environ.get("ProgramData", r"C:\ProgramData")) / "Microsoft/Windows/Start Menu/Programs",
        Path(os.environ.get("APPDATA", "")) / "Microsoft/Windows/Start Menu/Programs",
    ]
    apps: dict[str, str] = {}
    for root in roots:
        if not root.is_dir():
            continue
        for shortcut in root.rglob("*.lnk"):
            apps.setdefault(shortcut.stem, str(shortcut))
    return apps


def _windows_apps() -> dict[str, str]:
    return _windows_start_apps() or _windows_start_menu_shortcuts()


def _launch_windows(target: str) -> None:
    if target.lower().startswith("shell:appsfolder"):
        subprocess.Popen(["explorer.exe", target], creationflags=_hidden_window_flags())
    else:
        os.startfile(target)  # type: ignore[attr-defined]  # Windows-only API.


def _open_app_windows(app_name: str) -> str:
    key = app_name.lower()
    alias = WINDOWS_APP_ALIASES.get(key)
    if alias:
        try:
            _launch_windows(alias)
            return f"Opened {app_name}."
        except OSError:
            pass  # Alias not installed (e.g. Word); try the Start menu below.

    apps = _windows_apps()
    lowered = {name.lower(): (name, target) for name, target in apps.items()}
    match = lowered.get(key)
    if match is None:
        partial = [item for name, item in lowered.items() if key in name]
        partial.sort(key=lambda item: len(item[0]))
        match = partial[0] if partial else None

    if match is not None:
        display, target = match
        if not target.lower().endswith(".lnk") and not os.path.isabs(target):
            target = f"shell:AppsFolder\\{target}"
        try:
            _launch_windows(target)
            return f"Opened {display}."
        except OSError as exc:
            return f"I could not open {display}. {exc}"

    # Last resort: let Windows resolve it (PATH, App Paths registry, file association).
    try:
        _launch_windows(app_name)
        return f"Opened {app_name}."
    except OSError:
        return f"I could not find an app called {app_name}. Say `apps` to see what is installed."


def list_apps(limit: int = 80) -> str:
    if _is_windows():
        names = sorted(_windows_apps(), key=str.lower)
        if not names:
            return "I could not read the Start menu app list."
        visible = names[:limit]
        suffix = "" if len(names) <= limit else f"\n...and {len(names) - limit} more."
        return "Installed apps:\n" + "\n".join(f"  {name}" for name in visible) + suffix

    app_dirs = [Path("/Applications"), Path.home() / "Applications"]
    apps: list[str] = []

    for app_dir in app_dirs:
        if not app_dir.exists():
            continue
        for app in app_dir.glob("*.app"):
            apps.append(app.stem)

    if not apps:
        return "I could not find applications in /Applications or ~/Applications."

    names = sorted(set(apps), key=str.lower)
    visible = names[:limit]
    suffix = "" if len(names) <= limit else f"\n...and {len(names) - limit} more."
    return "Installed apps:\n" + "\n".join(f"  {name}" for name in visible) + suffix


def open_app(name: str) -> str:
    app_name = name.strip()
    if not app_name:
        return "Use `open app <name>`."

    system = platform.system()
    if system == "Windows":
        return _open_app_windows(app_name)
    if system != "Darwin":
        return "Opening apps is implemented for Windows and macOS only."

    result = subprocess.run(
        ["open", "-a", app_name],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode == 0:
        return f"Opened {app_name}."
    detail = result.stderr.strip() or result.stdout.strip()
    return f"I could not open {app_name}. {detail}".strip()


_KNOWN_FOLDERS = {
    "downloads": "Downloads",
    "documents": "Documents",
    "desktop": "Desktop",
    "pictures": "Pictures",
    "music": "Music",
    "videos": "Videos",
    "home": "",
}


def _resolve_folder(raw_path: str) -> Path:
    text = raw_path.strip().strip('"').strip("'") or "."
    known = _KNOWN_FOLDERS.get(text.lower())
    if known is not None:
        return (Path.home() / known).resolve()
    return Path(os.path.expandvars(text)).expanduser().resolve()


def open_folder(raw_path: str) -> str:
    path = _resolve_folder(raw_path)
    if not path.exists():
        return f"Folder does not exist: {path}"
    if not path.is_dir():
        return f"That path is not a folder: {path}"

    system = platform.system()
    if system == "Windows":
        try:
            os.startfile(str(path))  # type: ignore[attr-defined]  # Windows-only API.
        except OSError as exc:
            return f"I could not open {path}. {exc}"
        return f"Opened folder {path}."

    opener = "open" if system == "Darwin" else "xdg-open"
    result = subprocess.run([opener, str(path)], capture_output=True, text=True, check=False)
    if result.returncode == 0:
        return f"Opened folder {path}."
    detail = result.stderr.strip() or result.stdout.strip()
    return f"I could not open {path}. {detail}".strip()


def search_web(query: str) -> str:
    cleaned = query.strip()
    if not cleaned:
        return "Use `search web for <query>`."
    encoded = urllib.parse.urlencode({"q": cleaned})
    webbrowser.open(f"https://www.google.com/search?{encoded}")
    return f"Searching the web for: {cleaned}"


def current_time() -> str:
    return datetime.now().strftime("It is %A, %Y-%m-%d %H:%M:%S.")


def _battery_windows() -> str:
    import ctypes

    class SystemPowerStatus(ctypes.Structure):
        _fields_ = [
            ("ACLineStatus", ctypes.c_ubyte),
            ("BatteryFlag", ctypes.c_ubyte),
            ("BatteryLifePercent", ctypes.c_ubyte),
            ("SystemStatusFlag", ctypes.c_ubyte),
            ("BatteryLifeTime", ctypes.c_ulong),
            ("BatteryFullLifeTime", ctypes.c_ulong),
        ]

    status = SystemPowerStatus()
    if not ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(status)):  # type: ignore[attr-defined]
        return "I could not read battery status."
    if status.BatteryFlag == 128 or status.BatteryLifePercent == 255:
        return "No battery detected. This looks like a desktop PC on mains power."

    plugged = status.ACLineStatus == 1
    text = f"Battery is {status.BatteryLifePercent}% and {'charging' if plugged else 'not charging'}."
    if not plugged and status.BatteryLifeTime != 0xFFFFFFFF:
        hours, minutes = divmod(status.BatteryLifeTime // 60, 60)
        text += f" About {hours}h {minutes:02d}m remaining."
    return text


def battery_status() -> str:
    system = platform.system()
    if system == "Windows":
        return _battery_windows()
    if system != "Darwin":
        return "Battery status is implemented for Windows and macOS only."

    result = subprocess.run(["pmset", "-g", "batt"], capture_output=True, text=True, check=False)
    if result.returncode != 0:
        detail = result.stderr.strip() or result.stdout.strip()
        return f"I could not read battery status. {detail}".strip()

    output = " ".join(line.strip() for line in result.stdout.splitlines())
    percent = re.search(r"(\d+%)", output)
    charging = "charging" if "AC Power" in output else "not charging"
    if percent:
        return f"Battery is {percent.group(1)} and {charging}."
    return output or "Battery status is unavailable."


def list_workspace_files(limit: int = 80) -> str:
    root = Path.cwd()
    entries = sorted(root.iterdir(), key=lambda item: (not item.is_dir(), item.name.lower()))
    if not entries:
        return f"No files found in {root}."

    visible = entries[:limit]
    lines = [f"Files in {root}:"]
    for entry in visible:
        suffix = "/" if entry.is_dir() else ""
        lines.append(f"  {entry.name}{suffix}")
    if len(entries) > limit:
        lines.append(f"...and {len(entries) - limit} more.")
    return "\n".join(lines)
