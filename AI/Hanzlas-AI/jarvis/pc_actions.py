"""Extra Windows actions: Settings pages, closing apps (confirmed), screenshots."""

from __future__ import annotations

import os
from pathlib import Path
import platform
import subprocess
import time

from jarvis import monitor

SETTINGS_PAGES = {
    "wifi": "ms-settings:network-wifi", "wi-fi": "ms-settings:network-wifi", "network": "ms-settings:network",
    "bluetooth": "ms-settings:bluetooth", "display": "ms-settings:display", "sound": "ms-settings:sound",
    "update": "ms-settings:windowsupdate", "windows update": "ms-settings:windowsupdate",
    "apps": "ms-settings:appsfeatures", "privacy": "ms-settings:privacy", "microphone": "ms-settings:privacy-microphone",
    "battery": "ms-settings:batterysaver", "storage": "ms-settings:storagesense", "personalization": "ms-settings:personalization",
    "default apps": "ms-settings:defaultapps", "startup": "ms-settings:startupapps", "notifications": "ms-settings:notifications",
    "time": "ms-settings:dateandtime", "language": "ms-settings:regionlanguage", "accounts": "ms-settings:yourinfo",
}

# Never offered for closing: OS essentials and this assistant itself.
PROTECTED_PROCESSES = {
    "system", "system idle process", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe",
    "lsass.exe", "svchost.exe", "dwm.exe", "fontdrvhost.exe", "python.exe", "pythonw.exe", "py.exe", "explorer.exe",
}


def open_settings_page(name: str) -> str | None:
    key = name.lower().strip().removesuffix(" settings").strip()
    uri = SETTINGS_PAGES.get(key)
    if uri is None:
        return None
    if platform.system() != "Windows":
        return "Windows Settings pages are only available on Windows."
    os.startfile(uri)  # type: ignore[attr-defined]
    return f"Opened Windows Settings → {key}."


def find_processes(name: str) -> list[dict]:
    """Running processes whose executable name matches ``name`` (e.g. 'chrome' → chrome.exe)."""
    if monitor.psutil is None:
        return []
    needle = name.lower().strip().removesuffix(".exe")
    found = []
    for proc in monitor.psutil.process_iter(["pid", "name"]):
        pname = (proc.info.get("name") or "")
        low = pname.lower()
        if low in PROTECTED_PROCESSES:
            continue
        if low.removesuffix(".exe") == needle or (len(needle) >= 4 and low.startswith(needle)):
            found.append({"pid": proc.info["pid"], "name": pname})
    return found


def close_processes(pids: list[int]) -> str:
    if monitor.psutil is None:
        raise RuntimeError("Closing apps needs psutil (pip install psutil).")
    closed = 0
    for pid in pids:
        try:
            proc = monitor.psutil.Process(int(pid))
            if (proc.name() or "").lower() in PROTECTED_PROCESSES:
                continue
            proc.terminate()  # polite request, not a hard kill
            closed += 1
        except Exception:
            continue
    return f"Asked {closed} process(es) to close."


def screenshot(folder: Path | None = None) -> str:
    if platform.system() != "Windows":
        raise RuntimeError("Screenshots are implemented for Windows.")
    target_dir = folder or (Path.home() / "Pictures" / "Screenshots")
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / f"hanzla-{time.strftime('%Y%m%d-%H%M%S')}.png"
    script = (
        "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; "
        "$b=[System.Windows.Forms.SystemInformation]::VirtualScreen; "
        "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; "
        "$g=[System.Drawing.Graphics]::FromImage($bmp); "
        "$g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); "
        "$bmp.Save($env:HANZLA_SHOT,[System.Drawing.Imaging.ImageFormat]::Png)"
    )
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
        env={**os.environ, "HANZLA_SHOT": str(target)}, timeout=30, check=True, creationflags=flags,
    )
    return str(target)


# Fixed whitelist of built-in Windows tools. The key is chosen by the UI; no user text ever reaches a shell.
WINDOWS_TOOLS = {
    "taskmgr": ("Task Manager", ["taskmgr.exe"]),
    "cmd": ("Command Prompt", ["cmd.exe"]),
    "powershell": ("PowerShell", ["powershell.exe"]),
    "control": ("Control Panel", ["control.exe"]),
    "devmgmt": ("Device Manager", ["mmc.exe", "devmgmt.msc"]),
    "diskmgmt": ("Disk Management", ["mmc.exe", "diskmgmt.msc"]),
    "services": ("Services", ["mmc.exe", "services.msc"]),
    "eventvwr": ("Event Viewer", ["mmc.exe", "eventvwr.msc"]),
    "resmon": ("Resource Monitor", ["resmon.exe"]),
    "msinfo": ("System Information", ["msinfo32.exe"]),
    "cleanmgr": ("Disk Clean-up", ["cleanmgr.exe"]),
    "netconn": ("Network Connections", ["control.exe", "ncpa.cpl"]),
}


def open_windows_tool(key: str) -> str:
    entry = WINDOWS_TOOLS.get(key)
    if entry is None:
        raise ValueError("Unknown tool.")
    if platform.system() != "Windows":
        raise RuntimeError("Windows tools are only available on Windows.")
    label, argv = entry
    subprocess.Popen(argv)
    return f"Opened {label}."
