"""Multi-step triggers: cron-style schedules and background event conditions.

Examples
  schedule  every weekday at 09:00  -> run the saved workflow "Morning setup"
  event     battery below 20% (on battery) for 30 s -> close resource-heavy background apps

Like the workflow engine, triggers are plain data. Conditions come from a fixed list of readers and
actions from a fixed whitelist (see ``ACTION_TYPES``) - there is no "run a command" action, so a saved
trigger can never execute arbitrary code. Anything that would change files only *asks* for
confirmation. Every trigger has a cooldown and a daily cap so a bad rule cannot loop forever.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import json
import threading
import time
from typing import Any, Callable

from jarvis import monitor

try:
    import psutil
except ImportError:  # pragma: no cover
    psutil = None  # type: ignore[assignment]

METRICS = {
    "battery": "Battery level (%)",
    "ram": "RAM used (%)",
    "cpu": "CPU used (%)",
    "disk": "Disk used (%)",
    "process_running": "An app is running",
}
OPERATORS = ("<", ">")
ACTION_TYPES: dict[str, tuple[str, tuple[str, ...]]] = {
    "game_mode_on": ("Close background apps (Game Mode)", ()),
    "game_mode_off": ("Turn Game Mode off", ()),
    "notify": ("Show a notification", ("text",)),
    "speak": ("Say something aloud", ("text",)),
    "open_app": ("Open an application", ("name",)),
    "open_url": ("Open a website", ("url",)),
    "run_workflow": ("Run a saved workflow", ("id",)),
    "tidy_folder": ("Propose tidying a folder (asks first)", ("path",)),
    "note": ("Save a note", ("text",)),
}
UNATTENDED_DESTRUCTIVE = {"game_mode_on"}  # needs an explicit confirmation when the trigger is created
MIN_COOLDOWN = 60
MAX_FIRES_PER_DAY = 48


# --------------------------------------------------------------------------- #
# cron
# --------------------------------------------------------------------------- #

_RANGES = ((0, 59), (0, 23), (1, 31), (1, 12), (0, 7))  # day-of-week: 0 and 7 are both Sunday


def _parse_field(text: str, lo: int, hi: int, is_dow: bool = False) -> set[int]:
    values: set[int] = set()
    for part in text.split(","):
        step = 1
        if "/" in part:
            part, _, step_text = part.partition("/")
            step = int(step_text)
            if step < 1:
                raise ValueError("Step must be 1 or more.")
        if part in ("*", ""):
            start, end = lo, hi
        elif "-" in part:
            a, _, b = part.partition("-")
            start, end = int(a), int(b)
        else:
            start = end = int(part)
            if "/" in text and step > 1:
                end = hi
        if not (lo <= start <= hi and lo <= end <= hi and start <= end):
            raise ValueError(f"{part!r} is outside {lo}-{hi}.")
        values.update(range(start, end + 1, step))
    return values


def parse_cron(expr: str) -> tuple[set[int], ...]:
    fields = expr.split()
    if len(fields) != 5:
        raise ValueError("A schedule needs 5 fields: minute hour day-of-month month day-of-week (e.g. 0 9 * * 1-5).")
    parsed = tuple(_parse_field(f, lo, hi, i == 4) for i, (f, (lo, hi)) in enumerate(zip(fields, _RANGES)))
    return parsed[:4] + ({v % 7 for v in parsed[4]},)


def cron_matches(parsed: tuple[set[int], ...], when: datetime, raw: str = "") -> bool:
    minute, hour, dom, month, dow = parsed
    if when.minute not in minute or when.hour not in hour or when.month not in month:
        return False
    day_ok = when.day in dom
    weekday_ok = ((when.weekday() + 1) % 7) in dow
    fields = raw.split()
    dom_star = not fields or fields[2] == "*"
    dow_star = not fields or fields[4] == "*"
    if not dom_star and not dow_star:  # classic cron: either may match
        return day_ok or weekday_ok
    return day_ok and weekday_ok


# --------------------------------------------------------------------------- #
# validation
# --------------------------------------------------------------------------- #

def validate_trigger(kind: str, spec: Any, action: Any, cooldown: Any = 600) -> tuple[dict[str, Any], dict[str, Any], int]:
    if kind not in {"schedule", "event"}:
        raise ValueError("Trigger kind must be 'schedule' or 'event'.")
    if not isinstance(spec, dict) or not isinstance(action, dict):
        raise ValueError("Trigger needs a condition and an action.")
    clean_spec: dict[str, Any] = {}
    if kind == "schedule":
        cron = str(spec.get("cron", "")).strip()
        every = spec.get("every_minutes")
        if cron:
            parse_cron(cron)
            clean_spec["cron"] = cron
        elif every is not None:
            minutes = int(every)
            if not 1 <= minutes <= 1440:
                raise ValueError("'Every N minutes' must be between 1 and 1440.")
            clean_spec["every_minutes"] = minutes
        else:
            raise ValueError("Give a cron schedule or 'every N minutes'.")
    else:
        metric = str(spec.get("metric", ""))
        if metric not in METRICS:
            raise ValueError("Unknown condition.")
        clean_spec["metric"] = metric
        if metric == "process_running":
            name = str(spec.get("name", "")).strip().lower()
            if not name or len(name) > 64 or "/" in name or "\\" in name:
                raise ValueError("Give the app's file name, e.g. game.exe.")
            clean_spec["name"] = name
            clean_spec["op"] = ">"
            clean_spec["value"] = 0
        else:
            op = str(spec.get("op", "<"))
            if op not in OPERATORS:
                raise ValueError("Condition must be 'below' or 'above'.")
            value = float(spec.get("value"))
            if not 0 <= value <= 100:
                raise ValueError("Percent must be between 0 and 100.")
            clean_spec.update(op=op, value=value)
            if metric == "battery":
                clean_spec["unplugged_only"] = bool(spec.get("unplugged_only", True))
        clean_spec["for_seconds"] = max(0, min(3600, int(spec.get("for_seconds", 30))))
    kind_a = str(action.get("type", ""))
    if kind_a not in ACTION_TYPES:
        raise ValueError("Unknown action.")
    clean_action: dict[str, Any] = {"type": kind_a}
    for fld in ACTION_TYPES[kind_a][1]:
        value = action.get(fld)
        if value in (None, ""):
            raise ValueError(f"The action needs '{fld}'.")
        clean_action[fld] = int(value) if fld == "id" else str(value)[:400]
    if kind_a == "game_mode_on":
        clean_action["include_browsers"] = bool(action.get("include_browsers", False))
    if kind_a == "open_url" and not str(clean_action["url"]).lower().startswith(("http://", "https://")):
        raise ValueError("Only http(s) addresses can be opened.")
    return clean_spec, clean_action, max(MIN_COOLDOWN, min(86400, int(cooldown)))


def describe(kind: str, spec: dict[str, Any], action: dict[str, Any]) -> str:
    if kind == "schedule":
        when = f"On schedule {spec['cron']}" if "cron" in spec else f"Every {spec['every_minutes']} min"
    elif spec["metric"] == "process_running":
        when = f"When {spec['name']} is running"
    else:
        extra = " (on battery)" if spec.get("unplugged_only") else ""
        when = f"When {METRICS[spec['metric']].split(' (')[0].lower()} is {'below' if spec['op'] == '<' else 'above'} {spec['value']:g}%{extra}"
    return f"{when} → {ACTION_TYPES[action['type']][0].lower()}"


# --------------------------------------------------------------------------- #
# engine
# --------------------------------------------------------------------------- #

def default_readers() -> dict[str, Callable[[dict[str, Any]], float | None]]:
    def battery(spec: dict[str, Any]) -> float | None:
        info = monitor.battery_info()
        if not info.get("present"):
            return None
        if spec.get("unplugged_only") and info.get("charging"):
            return None
        return float(info["percent"])

    def process_running(spec: dict[str, Any]) -> float | None:
        if psutil is None:
            return None
        wanted = spec["name"]
        for proc in psutil.process_iter(["name"]):
            if (proc.info.get("name") or "").lower() == wanted:
                return 1.0
        return 0.0

    return {
        "battery": battery,
        "ram": lambda spec: float(monitor.memory_info().get("percent", 0)),
        "cpu": lambda spec: float(monitor.cpu_info().get("percent", 0)),
        "disk": lambda spec: float(monitor.disk_info().get("percent", 0)),
        "process_running": process_running,
    }


@dataclass
class _State:
    held_since: float | None = None
    armed: bool = True
    last_minute: str = ""


class TriggerEngine:
    def __init__(
        self,
        memory: Any,
        actions: dict[str, Callable[[dict[str, Any]], str]],
        on_event: Callable[[str, str], None] | None = None,
        readers: dict[str, Callable[[dict[str, Any]], float | None]] | None = None,
        interval: float = 15.0,
    ) -> None:
        self.memory = memory
        self.actions = actions
        self.on_event = on_event or (lambda category, text: None)
        self.readers = readers or default_readers()
        self.interval = interval
        self._state: dict[int, _State] = {}
        self._fires: dict[int, tuple[str, int]] = {}
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.last_error: str | None = None

    # -- lifecycle -------------------------------------------------------------- #

    def start(self) -> None:
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._loop, daemon=True, name="hanzla-triggers")
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _loop(self) -> None:
        while not self._stop.wait(self.interval):
            try:
                self.tick()
            except Exception as exc:  # a broken trigger must never kill the loop
                self.last_error = str(exc)

    # -- evaluation ---------------------------------------------------------------- #

    def tick(self, now: float | None = None) -> list[str]:
        now = time.time() if now is None else now
        when = datetime.fromtimestamp(now)
        fired: list[str] = []
        for row in self.memory.list_triggers():
            if not row["enabled"]:
                continue
            tid = int(row["id"])
            state = self._state.setdefault(tid, _State())
            try:
                spec, action = json.loads(row["spec"]), json.loads(row["action"])
                due = self._schedule_due(spec, state, when, row) if row["kind"] == "schedule" else self._event_due(spec, state, now)
                if due and self._allowed(tid, int(row["cooldown_seconds"]), row["last_fired"], now, when):
                    self._fire(tid, str(row["name"]), action)
                    fired.append(str(row["name"]))
            except Exception as exc:
                self.last_error = f"{row['name']}: {exc}"
        return fired

    def _schedule_due(self, spec: dict[str, Any], state: _State, when: datetime, row: Any) -> bool:
        minute_key = when.strftime("%Y%m%d%H%M")
        if minute_key == state.last_minute:
            return False
        if "every_minutes" in spec:
            last = row["last_fired"]
            if last:
                elapsed = (when - datetime.fromisoformat(last)).total_seconds()
                if elapsed < spec["every_minutes"] * 60 - 5:
                    return False
            state.last_minute = minute_key
            return True
        if cron_matches(parse_cron(spec["cron"]), when, spec["cron"]):
            state.last_minute = minute_key
            return True
        return False

    def _event_due(self, spec: dict[str, Any], state: _State, now: float) -> bool:
        value = self.readers[spec["metric"]](spec)
        holds = value is not None and (value < spec["value"] if spec["op"] == "<" else value > spec["value"])
        if spec["metric"] == "process_running":
            holds = value == 1.0
        if not holds:
            state.held_since, state.armed = None, True  # condition cleared: re-arm for next time
            return False
        if state.held_since is None:
            state.held_since = now
        return state.armed and now - state.held_since >= spec.get("for_seconds", 30)

    def _allowed(self, tid: int, cooldown: int, last_fired: str, now: float, when: datetime) -> bool:
        if last_fired:
            try:
                if (when - datetime.fromisoformat(last_fired)).total_seconds() < cooldown:
                    return False
            except ValueError:
                pass
        day, count = self._fires.get(tid, ("", 0))
        today = when.strftime("%Y%m%d")
        return not (day == today and count >= MAX_FIRES_PER_DAY)

    def _fire(self, tid: int, name: str, action: dict[str, Any]) -> None:
        state = self._state[tid]
        state.armed = False  # event triggers fire once per episode
        today = datetime.now().strftime("%Y%m%d")
        day, count = self._fires.get(tid, (today, 0))
        self._fires[tid] = (today, (count if day == today else 0) + 1)
        handler = self.actions.get(action["type"])
        if handler is None:
            raise ValueError(f"No handler for {action['type']}")
        try:
            result = handler(action)
        finally:
            self.memory.mark_trigger_fired(tid)
        self.on_event("trigger", f"{name}: {result}"[:200])

    def run_now(self, tid: int) -> str:
        """Fire one trigger's action immediately (the UI's 'Test' button). Respects no cooldown."""
        for row in self.memory.list_triggers():
            if int(row["id"]) == tid:
                self._state.setdefault(tid, _State())
                action = json.loads(row["action"])
                result = self.actions[action["type"]](action)
                self.on_event("trigger", f"{row['name']} (test): {result}"[:200])
                return str(result)
        raise ValueError("Trigger not found.")
