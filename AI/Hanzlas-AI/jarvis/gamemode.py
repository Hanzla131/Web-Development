"""Game Mode: free RAM before gaming by closing a short, explicit list of background apps.

Safety design (this feature ends processes, so it is deliberately conservative):
* It never "kills the biggest processes". It only considers apps on a fixed *closable* list (cloud
  sync, chat clients, updaters ...) plus names the user adds themselves. Browsers are opt-in.
* A never-touch list (Windows core, shell, audio, security, Ollama, this app and anything it started,
  the window you are using right now) always wins over every other rule.
* Only processes owned by the current Windows user are considered.
* A preview is always available, and the apps closed are remembered so "Restore apps" can start them
  again.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import os
from pathlib import Path
import platform
import subprocess
import threading
import time
from typing import Any

try:  # psutil is optional everywhere else in the app, so stay importable without it
    import psutil
except ImportError:  # pragma: no cover
    psutil = None  # type: ignore[assignment]

CLOSABLE: dict[str, set[str]] = {
    "Cloud sync & chat": {
        "onedrive.exe", "teams.exe", "ms-teams.exe", "slack.exe", "skype.exe", "dropbox.exe",
        "googledrivefs.exe", "megasync.exe",
    },
    "Updaters & helpers": {
        "creative cloud.exe", "ccxprocess.exe", "adobeipcbroker.exe", "cclibrary.exe", "adobe desktop service.exe",
        "acrotray.exe", "googleupdate.exe", "msedgeupdate.exe", "jusched.exe", "ituneshelper.exe",
        "applemobiledevicehelper.exe", "onedrivestandaloneupdater.exe",
    },
    "Browsers": {"chrome.exe", "msedge.exe", "firefox.exe", "brave.exe", "opera.exe", "vivaldi.exe"},
}
OPT_IN = {"Browsers"}

NEVER_TOUCH = {
    "system", "system idle process", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe",
    "services.exe", "lsass.exe", "svchost.exe", "dwm.exe", "fontdrvhost.exe", "explorer.exe", "audiodg.exe",
    "ctfmon.exe", "sihost.exe", "taskhostw.exe", "runtimebroker.exe", "searchhost.exe", "searchindexer.exe",
    "startmenuexperiencehost.exe", "shellexperiencehost.exe", "textinputhost.exe", "applicationframehost.exe",
    "dllhost.exe", "conhost.exe", "taskmgr.exe", "msmpeng.exe", "securityhealthservice.exe", "spoolsv.exe",
    "wudfhost.exe", "python.exe", "pythonw.exe", "py.exe", "msedgewebview2.exe", "ollama.exe", "ollama app.exe",
    "ollama_llama_server.exe", "steam.exe", "epicgameslauncher.exe", "battle.net.exe", "origin.exe",
    "eadesktop.exe", "ubisoftconnect.exe", "upc.exe", "gog galaxy.exe", "galaxyclient.exe", "discord.exe",
    "spotify.exe", "obs64.exe", "obs32.exe", "nvcontainer.exe", "nvidia share.exe", "amdrsserv.exe",
}
MIN_MB_DEFAULT = 60


@dataclass
class Candidate:
    name: str
    category: str
    pids: list[int] = field(default_factory=list)
    memory_mb: float = 0.0
    exe: str = ""

    def public(self) -> dict[str, Any]:
        return {"name": self.name, "category": self.category, "count": len(self.pids), "memory_mb": round(self.memory_mb)}


def parse_extra(raw: str | None) -> set[str]:
    """User-defined extra app names, e.g. "epicwebhelper.exe, cortana.exe". Names only - never paths."""
    names: set[str] = set()
    for part in (raw or "").replace(";", ",").split(","):
        name = part.strip().lower()
        if name and "/" not in name and "\\" not in name and len(name) <= 64:
            names.add(name if name.endswith(".exe") else name + ".exe")
    return names - NEVER_TOUCH


def _foreground_pid() -> int | None:
    if platform.system() != "Windows":
        return None
    try:
        import ctypes

        user32 = ctypes.windll.user32  # type: ignore[attr-defined]
        pid = ctypes.c_ulong()
        user32.GetWindowThreadProcessId(user32.GetForegroundWindow(), ctypes.byref(pid))
        return int(pid.value) or None
    except Exception:
        return None


class GameMode:
    def __init__(self, on_event: Any = None) -> None:
        self._lock = threading.Lock()
        self.enabled = False
        self.since: float | None = None
        self.closed: list[dict[str, Any]] = []
        self.freed_mb = 0
        self._exes: list[str] = []
        self._on_event = on_event

    @property
    def supported(self) -> bool:
        return psutil is not None

    # -- scanning ------------------------------------------------------------ #

    def scan(self, include_browsers: bool = False, extra: set[str] | None = None, min_mb: int = MIN_MB_DEFAULT) -> list[Candidate]:
        if psutil is None:
            raise RuntimeError("Game Mode needs psutil (pip install psutil).")
        extra = extra or set()
        me = psutil.Process()
        try:
            me_user = me.username()
        except Exception:
            me_user = None
        protected = {me.pid, os.getppid()}
        try:
            protected |= {c.pid for c in me.children(recursive=True)}
            protected |= {p.pid for p in me.parents()}
        except Exception:
            pass
        fg = _foreground_pid()
        if fg:
            protected.add(fg)
            try:
                protected |= {p.pid for p in psutil.Process(fg).parents()}
            except Exception:
                pass
        categories: dict[str, str] = {}
        for category, names in CLOSABLE.items():
            if category in OPT_IN and not include_browsers:
                continue
            for n in names:
                categories[n] = category
        for n in extra:
            categories.setdefault(n, "Your list")
        groups: dict[str, Candidate] = {}
        for proc in psutil.process_iter(["pid", "name", "username", "memory_info", "exe"]):
            try:
                info = proc.info
                name = (info.get("name") or "").lower()
                if not name or name in NEVER_TOUCH or name not in categories or info["pid"] in protected:
                    continue
                if me_user and info.get("username") and info["username"] != me_user:
                    continue  # another user's (or the system's) process
                rss = (info.get("memory_info").rss if info.get("memory_info") else 0) / 1048576
                cand = groups.setdefault(name, Candidate(name, categories[name], exe=info.get("exe") or ""))
                cand.pids.append(info["pid"])
                cand.memory_mb += rss
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue
        return sorted((c for c in groups.values() if c.memory_mb >= min_mb), key=lambda c: -c.memory_mb)

    # -- enable / disable -------------------------------------------------------- #

    def enable(self, include_browsers: bool = False, extra: set[str] | None = None, min_mb: int = MIN_MB_DEFAULT) -> dict[str, Any]:
        if psutil is None:
            raise RuntimeError("Game Mode needs psutil (pip install psutil).")
        with self._lock:
            candidates = self.scan(include_browsers, extra, min_mb)
            before = psutil.virtual_memory().available
            procs: list[Any] = []
            closed: list[dict[str, Any]] = []
            exes: list[str] = []
            for cand in candidates:
                count = 0
                for pid in cand.pids:
                    try:
                        proc = psutil.Process(pid)
                        proc.terminate()
                        procs.append(proc)
                        count += 1
                    except (psutil.NoSuchProcess, psutil.AccessDenied):
                        continue
                if count:
                    closed.append({**cand.public(), "count": count})
                    if cand.exe and cand.exe not in exes:
                        exes.append(cand.exe)
            if procs:
                _gone, alive = psutil.wait_procs(procs, timeout=3)
                for proc in alive:  # background helpers ignore polite requests; these are all on the closable list
                    try:
                        proc.kill()
                    except (psutil.NoSuchProcess, psutil.AccessDenied):
                        pass
                time.sleep(0.4)
            freed = max(0, round((psutil.virtual_memory().available - before) / 1048576))
            self.enabled = True
            self.since = time.time()
            self.closed = closed
            self._exes = exes
            self.freed_mb = freed
            if self._on_event:
                self._on_event("gamemode", f"on: closed {sum(c['count'] for c in closed)} processes, ~{freed} MB freed")
            return self.status()

    def disable(self, restore: bool = False) -> dict[str, Any]:
        with self._lock:
            restored = 0
            if restore and platform.system() == "Windows":
                for exe in self._exes:
                    path = Path(exe)
                    if path.is_file() and path.suffix.lower() == ".exe":  # only programs we ourselves closed
                        try:
                            subprocess.Popen([str(path)], creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                            restored += 1
                        except OSError:
                            pass
            self.enabled = False
            self.since = None
            result = {**self.status(), "restored": restored}
            self.closed, self._exes, self.freed_mb = [], [], 0
            if self._on_event:
                self._on_event("gamemode", f"off (restored {restored} apps)")
            return result

    def status(self) -> dict[str, Any]:
        return {
            "supported": self.supported,
            "enabled": self.enabled,
            "since": self.since,
            "closed": list(self.closed),
            "freed_mb": self.freed_mb,
        }


def free_ram_snapshot() -> dict[str, float] | None:
    if psutil is None:
        return None
    vm = psutil.virtual_memory()
    return {"available_mb": round(vm.available / 1048576), "total_mb": round(vm.total / 1048576), "percent": vm.percent}
