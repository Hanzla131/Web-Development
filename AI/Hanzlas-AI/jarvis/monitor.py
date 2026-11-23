"""Live system information.

Uses ``psutil`` when installed (accurate, cross-platform). If it is missing or fails to
install (for example on a brand-new Python release without wheels), a small fallback based
on the standard library and Windows APIs keeps the dashboard working.
"""

from __future__ import annotations

import os
import platform
import shutil
import shutil as _shutil
import socket
import subprocess
import threading
import time
from typing import Any

try:  # psutil is optional by design.
    import psutil  # type: ignore
except Exception:  # pragma: no cover - depends on the machine
    psutil = None  # type: ignore

_BOOT = time.time()


def _windows_memory() -> tuple[int, int] | None:
    """(total, available) bytes via GlobalMemoryStatusEx, or None."""
    if platform.system() != "Windows":
        return None
    import ctypes

    class MemoryStatus(ctypes.Structure):
        _fields_ = [
            ("dwLength", ctypes.c_ulong),
            ("dwMemoryLoad", ctypes.c_ulong),
            ("ullTotalPhys", ctypes.c_ulonglong),
            ("ullAvailPhys", ctypes.c_ulonglong),
            ("ullTotalPageFile", ctypes.c_ulonglong),
            ("ullAvailPageFile", ctypes.c_ulonglong),
            ("ullTotalVirtual", ctypes.c_ulonglong),
            ("ullAvailVirtual", ctypes.c_ulonglong),
            ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
        ]

    status = MemoryStatus()
    status.dwLength = ctypes.sizeof(MemoryStatus)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):  # type: ignore[attr-defined]
        return None
    return int(status.ullTotalPhys), int(status.ullAvailPhys)


def _linux_memory() -> tuple[int, int] | None:
    try:
        info: dict[str, int] = {}
        with open("/proc/meminfo", encoding="utf-8") as handle:
            for line in handle:
                key, _, rest = line.partition(":")
                info[key] = int(rest.split()[0]) * 1024
        return info["MemTotal"], info.get("MemAvailable", info.get("MemFree", 0))
    except (OSError, ValueError, KeyError):
        return None


def memory_info() -> dict[str, Any]:
    if psutil is not None:
        vm = psutil.virtual_memory()
        total, available = int(vm.total), int(vm.available)
    else:
        pair = _windows_memory() or _linux_memory()
        if pair is None:
            return {"total": 0, "used": 0, "percent": 0.0, "available": False}
        total, available = pair
    used = total - available
    info = {
        "total": total,
        "used": used,
        "percent": round(used / total * 100, 1) if total else 0.0,
        "available": True,
    }
    if psutil is not None:
        try:
            sw = psutil.swap_memory()
            info["swap_total"], info["swap_used"], info["swap_percent"] = int(sw.total), int(sw.used), round(float(sw.percent), 1)
        except Exception:
            pass
    return info


_last_cpu: tuple[float, float] | None = None


def _fallback_cpu_percent() -> float:
    """Approximate CPU load from the 1-minute load average when psutil is absent."""
    global _last_cpu
    try:
        load = os.getloadavg()[0]  # type: ignore[attr-defined]
        return round(min(100.0, load / (os.cpu_count() or 1) * 100), 1)
    except (AttributeError, OSError):
        pass
    if platform.system() == "Windows":
        import ctypes

        class FileTime(ctypes.Structure):
            _fields_ = [("lo", ctypes.c_ulong), ("hi", ctypes.c_ulong)]

        idle, kernel, user = FileTime(), FileTime(), FileTime()
        if not ctypes.windll.kernel32.GetSystemTimes(  # type: ignore[attr-defined]
            ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user)
        ):
            return 0.0
        to_int = lambda ft: (ft.hi << 32) | ft.lo  # noqa: E731
        idle_t, total_t = to_int(idle), to_int(kernel) + to_int(user)
        previous, _last_cpu = _last_cpu, (idle_t, total_t)
        if previous is None:
            return 0.0
        d_idle, d_total = idle_t - previous[0], total_t - previous[1]
        return round((1 - d_idle / d_total) * 100, 1) if d_total > 0 else 0.0
    return 0.0


def cpu_info() -> dict[str, Any]:
    if psutil is not None:
        percent = float(psutil.cpu_percent(interval=None))
        cores = psutil.cpu_count(logical=True) or os.cpu_count() or 1
        info: dict[str, Any] = {"percent": round(percent, 1), "cores": cores}
        try:
            info["per_core"] = [round(float(v), 1) for v in psutil.cpu_percent(interval=None, percpu=True)]
        except Exception:
            info["per_core"] = []
        try:
            info["physical"] = psutil.cpu_count(logical=False) or cores
            freq = psutil.cpu_freq()
            if freq:
                info["freq_mhz"] = int(freq.current)
                info["freq_max_mhz"] = int(freq.max) if freq.max else None
        except Exception:
            pass
        return info
    percent = _fallback_cpu_percent()
    cores = os.cpu_count() or 1
    return {"percent": round(percent, 1), "cores": cores, "per_core": []}


def disk_info(path: str | None = None) -> dict[str, Any]:
    target = path or (os.environ.get("SystemDrive", "C:") + "\\" if platform.system() == "Windows" else "/")
    try:
        total, used, free = shutil.disk_usage(target)
    except OSError:
        return {"total": 0, "used": 0, "free": 0, "percent": 0.0, "path": target}
    return {
        "total": total,
        "used": used,
        "free": free,
        "percent": round(used / total * 100, 1) if total else 0.0,
        "path": target,
    }


def battery_info() -> dict[str, Any]:
    if psutil is not None:
        try:
            battery = psutil.sensors_battery()
        except Exception:
            battery = None
        if battery is None:
            return {"present": False}
        return {
            "present": True,
            "percent": round(float(battery.percent), 0),
            "charging": bool(battery.power_plugged),
            "seconds_left": battery.secsleft if isinstance(battery.secsleft, int) and battery.secsleft > 0 else None,
        }
    if platform.system() == "Windows":
        import ctypes

        class PowerStatus(ctypes.Structure):
            _fields_ = [
                ("ACLineStatus", ctypes.c_ubyte),
                ("BatteryFlag", ctypes.c_ubyte),
                ("BatteryLifePercent", ctypes.c_ubyte),
                ("SystemStatusFlag", ctypes.c_ubyte),
                ("BatteryLifeTime", ctypes.c_ulong),
                ("BatteryFullLifeTime", ctypes.c_ulong),
            ]

        status = PowerStatus()
        if ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(status)):  # type: ignore[attr-defined]
            if status.BatteryFlag != 128 and status.BatteryLifePercent != 255:
                return {
                    "present": True,
                    "percent": int(status.BatteryLifePercent),
                    "charging": status.ACLineStatus == 1,
                    "seconds_left": None,
                }
    return {"present": False}


_net_cache: dict[str, Any] = {"t": 0.0, "online": False}
_net_prev: tuple[float, int, int] | None = None


def _is_online() -> bool:
    """Cached for 10 s so the dashboard never stalls on a slow connection check."""
    now = time.time()
    if now - _net_cache["t"] < 10:
        return bool(_net_cache["online"])
    try:
        with socket.create_connection(("1.1.1.1", 53), timeout=1.0):
            _net_cache["online"] = True
    except OSError:
        _net_cache["online"] = False
    _net_cache["t"] = now
    return bool(_net_cache["online"])


def network_info() -> dict[str, Any]:
    global _net_prev
    info: dict[str, Any] = {"online": _is_online(), "down_bps": 0, "up_bps": 0}
    if psutil is not None:
        try:
            counters = psutil.net_io_counters()
            now = time.time()
            sent, recv = int(counters.bytes_sent), int(counters.bytes_recv)
            info["sent"], info["received"] = sent, recv
            if _net_prev is not None and now > _net_prev[0]:
                dt = now - _net_prev[0]
                info["up_bps"] = max(0, int((sent - _net_prev[1]) / dt))
                info["down_bps"] = max(0, int((recv - _net_prev[2]) / dt))
            _net_prev = (now, sent, recv)
        except Exception:
            pass
    return info


_PSEUDO_FS = {"squashfs", "tmpfs", "devtmpfs", "overlay", "iso9660", "proc", "sysfs", "cgroup", "fuse.rclone"}


def disks_info() -> list[dict[str, Any]]:
    """Every mounted fixed drive (C:, D:, ...) with usage."""
    rows: list[dict[str, Any]] = []
    if psutil is not None:
        try:
            for part in psutil.disk_partitions(all=False):
                if "cdrom" in (part.opts or "").lower() or not part.fstype or part.fstype.lower() in _PSEUDO_FS:
                    continue
                try:
                    u = psutil.disk_usage(part.mountpoint)
                except Exception:
                    continue
                if u.total < 100 * 1024 ** 2:
                    continue  # tiny recovery / boot partitions are noise
                rows.append({"path": part.mountpoint, "fs": part.fstype, "total": int(u.total), "used": int(u.used),
                             "free": int(u.free), "percent": round(float(u.percent), 1)})
        except Exception:
            pass
    if not rows:
        d = disk_info()
        if d.get("total"):
            rows.append({**d, "fs": ""})
    return rows[:8]


_gpu_cache: dict[str, Any] = {"t": 0.0, "data": None}


def gpu_info() -> dict[str, Any] | None:
    """NVIDIA GPU via nvidia-smi if present (cached 5 s). None when there is no such GPU."""
    now = time.time()
    if now - _gpu_cache["t"] < 5:
        return _gpu_cache["data"]
    _gpu_cache["t"] = now
    _gpu_cache["data"] = None
    exe = _shutil.which("nvidia-smi")
    if not exe:
        return None
    try:
        out = subprocess.run(
            [exe, "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=2, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        ).stdout.strip().splitlines()[0]
        name, util, mem_used, mem_total, temp = [x.strip() for x in out.split(",")]
        _gpu_cache["data"] = {"name": name, "percent": float(util), "mem_used": int(float(mem_used) * 1024 ** 2),
                              "mem_total": int(float(mem_total) * 1024 ** 2), "temp_c": float(temp)}
    except Exception:
        _gpu_cache["data"] = None
    return _gpu_cache["data"]


def temperature_info() -> float | None:
    """Hottest CPU/board sensor in °C when the OS exposes one (rare on Windows)."""
    if psutil is None or not hasattr(psutil, "sensors_temperatures"):
        return None
    try:
        temps = psutil.sensors_temperatures()  # type: ignore[attr-defined]
        values = [t.current for group in temps.values() for t in group if t.current]
        return round(max(values), 0) if values else None
    except Exception:
        return None


_procs: dict[int, Any] = {}
_proc_lock = threading.Lock()


def top_processes(limit: int = 15, sort: str = "memory") -> list[dict[str, Any]]:
    """Running processes with memory and CPU %. ``sort`` is 'memory' or 'cpu'."""
    if psutil is None:
        return []
    rows: list[dict[str, Any]] = []
    with _proc_lock:
        alive = set()
        for proc in psutil.process_iter(["pid", "name", "memory_info", "num_threads", "username"]):
            try:
                pid = proc.info["pid"]
                alive.add(pid)
                cached = _procs.get(pid)
                if cached is None:
                    _procs[pid] = cached = proc
                    cached.cpu_percent(None)  # prime; real value appears on the next refresh
                    cpu = 0.0
                else:
                    cpu = cached.cpu_percent(None)
                mem = proc.info["memory_info"].rss if proc.info.get("memory_info") else 0
                rows.append({"pid": pid, "name": proc.info["name"] or "?", "memory": int(mem),
                             "cpu": round(cpu / (psutil.cpu_count() or 1), 1), "threads": proc.info.get("num_threads") or 0})
            except Exception:
                continue
        for pid in [p for p in _procs if p not in alive]:
            _procs.pop(pid, None)
    rows.sort(key=lambda row: row["cpu" if sort == "cpu" else "memory"], reverse=True)
    return rows[:limit]


def health(snap: dict[str, Any]) -> dict[str, Any]:
    """Plain-language health verdict: score 0-100, a label and a list of what needs attention."""
    alerts: list[dict[str, str]] = []
    score = 100.0
    cpu, mem, disk = snap["cpu"]["percent"], snap["memory"].get("percent", 0), snap["disk"]["percent"]
    if cpu >= 90:
        alerts.append({"level": "bad", "text": f"CPU is almost maxed out ({cpu:.0f}%). Close heavy apps."}); score -= 30
    elif cpu >= 70:
        alerts.append({"level": "warn", "text": f"CPU is busy ({cpu:.0f}%)."}); score -= 12
    if mem >= 90:
        alerts.append({"level": "bad", "text": f"RAM is nearly full ({mem:.0f}%). Close apps you do not need."}); score -= 30
    elif mem >= 75:
        alerts.append({"level": "warn", "text": f"RAM usage is high ({mem:.0f}%)."}); score -= 12
    if disk >= 95:
        alerts.append({"level": "bad", "text": f"Drive {snap['disk']['path']} is almost full ({disk:.0f}%)."}); score -= 25
    elif disk >= 85:
        alerts.append({"level": "warn", "text": f"Drive {snap['disk']['path']} is getting full ({disk:.0f}%)."}); score -= 10
    bat = snap["battery"]
    if bat.get("present") and not bat.get("charging") and bat.get("percent", 100) <= 20:
        alerts.append({"level": "bad", "text": f"Battery is low ({int(bat['percent'])}%). Plug in the charger."}); score -= 15
    if not snap["network"]["online"]:
        alerts.append({"level": "warn", "text": "No internet connection."}); score -= 8
    temp = snap.get("temp_c")
    if temp and temp >= 85:
        alerts.append({"level": "bad", "text": f"PC is running hot ({temp:.0f}°C)."}); score -= 15
    score = max(0, min(100, round(score)))
    label = "Excellent" if score >= 90 else "Good" if score >= 75 else "Needs attention" if score >= 50 else "Critical"
    if not alerts:
        alerts.append({"level": "ok", "text": "Everything looks healthy. No action needed."})
    return {"score": score, "label": label, "alerts": alerts}


def snapshot(include_processes: bool = False, sort: str = "memory") -> dict[str, Any]:
    data: dict[str, Any] = {
        "cpu": cpu_info(),
        "memory": memory_info(),
        "disk": disk_info(),
        "disks": disks_info(),
        "battery": battery_info(),
        "network": network_info(),
        "gpu": gpu_info(),
        "temp_c": temperature_info(),
        "os": f"{platform.system()} {platform.release()}",
        "python": platform.python_version(),
        "host": platform.node(),
        "uptime_seconds": int(time.time() - _BOOT),
        "system_uptime_seconds": int(time.time() - psutil.boot_time()) if psutil is not None else None,
        "process_count": len(psutil.pids()) if psutil is not None else None,
        "psutil": psutil is not None,
    }
    data["health"] = health(data)
    if include_processes:
        data["processes"] = top_processes(sort=sort)
    return data


def _gb(value: int) -> str:
    return f"{value / 1024 ** 3:.1f} GB"


def describe() -> str:
    """Plain-text summary used by chat/voice ('how much RAM am I using?')."""
    snap = snapshot()
    mem, cpu, disk, bat = snap["memory"], snap["cpu"], snap["disk"], snap["battery"]
    lines = []
    if mem.get("available"):
        lines.append(f"RAM: {_gb(mem['used'])} of {_gb(mem['total'])} in use ({mem['percent']}%).")
    lines.append(f"CPU: {cpu['percent']}% across {cpu['cores']} logical cores.")
    lines.append(f"Disk {disk['path']}: {_gb(disk['free'])} free of {_gb(disk['total'])}.")
    if bat.get("present"):
        lines.append(f"Battery: {int(bat['percent'])}% ({'charging' if bat['charging'] else 'on battery'}).")
    else:
        lines.append("Battery: none detected (desktop or mains power).")
    lines.append("Network: " + ("online." if snap["network"]["online"] else "offline."))
    return "\n".join(lines)


def prime() -> None:
    """Call once at start-up so the first CPU reading is meaningful."""
    if psutil is not None:
        psutil.cpu_percent(interval=None)
    else:
        _fallback_cpu_percent()
