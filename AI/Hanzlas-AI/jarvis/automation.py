"""Multi-step workflows with visible progress, cancellation and confirmation steps.

Workflows are plain data (a list of ``{"type": ..., ...}`` steps). Only the step types
listed in ``STEP_TYPES`` exist - there is deliberately no "run shell command" step, so
neither a saved workflow nor AI output can execute arbitrary code.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import json
import threading
import time
from typing import Any, Callable

# type -> (label, required fields)
STEP_TYPES: dict[str, tuple[str, tuple[str, ...]]] = {
    "open_app": ("Open an application", ("name",)),
    "open_url": ("Open a website", ("url",)),
    "open_folder": ("Open a folder", ("path",)),
    "spotify_play": ("Play music on Spotify", ("query",)),
    "email_draft": ("Prepare an email draft", ("to", "subject", "body")),
    "summarize_file": ("Find & summarise a document", ("path",)),
    "note": ("Save a note", ("text",)),
    "remind": ("Create a reminder", ("text", "at")),
    "web_extract": ("Read a web page silently (headless)", ("url",)),
    "game_mode_on": ("Game Mode: close background apps", ()),
    "tidy_folder": ("Propose tidying a folder", ("path",)),
    "wait": ("Wait (seconds, max 60)", ("seconds",)),
    "confirm": ("Ask me to confirm before continuing", ("message",)),
}

Action = Callable[[dict[str, Any]], str]


def validate_steps(steps: Any) -> list[dict[str, Any]]:
    if not isinstance(steps, list) or not steps:
        raise ValueError("A workflow needs at least one step.")
    if len(steps) > 25:
        raise ValueError("A workflow can have at most 25 steps.")
    clean: list[dict[str, Any]] = []
    for index, step in enumerate(steps, start=1):
        if not isinstance(step, dict) or step.get("type") not in STEP_TYPES:
            raise ValueError(f"Step {index}: unknown step type.")
        _, required = STEP_TYPES[step["type"]]
        item = {"type": step["type"]}
        for key in required:
            value = str(step.get(key, "")).strip()
            if not value:
                raise ValueError(f"Step {index}: '{key}' is required.")
            item[key] = value[:2000]
        if step["type"] == "wait":
            try:
                item["seconds"] = str(max(1, min(60, int(float(item["seconds"])))))
            except ValueError as exc:
                raise ValueError(f"Step {index}: seconds must be a number.") from exc
        clean.append(item)
    return clean


@dataclass
class Run:
    id: int
    name: str
    steps: list[dict[str, Any]]
    status: str = "running"  # running | waiting | done | cancelled | failed
    results: list[dict[str, str]] = field(default_factory=list)
    current: int = 0
    cancel: threading.Event = field(default_factory=threading.Event)
    gate: threading.Event = field(default_factory=threading.Event)
    approved: bool = False
    started: float = field(default_factory=time.time)

    def public(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "status": self.status,
            "current": self.current,
            "steps": [
                {
                    **step,
                    "prompt": step.get("message", "") if step.get("type") == "confirm" else "",
                    "state": (self.results[i]["state"] if i < len(self.results) else "pending"),
                    "message": (self.results[i]["message"] if i < len(self.results) else ""),
                }
                for i, step in enumerate(self.steps)
            ],
        }


class AutomationEngine:
    def __init__(self, actions: dict[str, Action], on_event: Callable[[str, str, str], None] | None = None) -> None:
        self._actions = actions
        self._runs: dict[int, Run] = {}
        self._counter = 0
        self._lock = threading.Lock()
        self._on_event = on_event or (lambda *_: None)

    def start(self, name: str, steps: list[dict[str, Any]]) -> Run:
        steps = validate_steps(steps)
        with self._lock:
            self._counter += 1
            run = Run(self._counter, name, steps)
            self._runs[run.id] = run
            # keep only the 20 most recent runs in memory
            for old in sorted(self._runs)[:-20]:
                del self._runs[old]
        threading.Thread(target=self._execute, args=(run,), daemon=True).start()
        return run

    def get(self, run_id: int) -> Run | None:
        return self._runs.get(run_id)

    def list(self) -> list[dict[str, Any]]:
        return [run.public() for run in sorted(self._runs.values(), key=lambda r: -r.id)]

    def cancel(self, run_id: int) -> bool:
        run = self._runs.get(run_id)
        if not run or run.status not in {"running", "waiting"}:
            return False
        run.cancel.set()
        run.gate.set()
        return True

    def respond(self, run_id: int, approve: bool) -> bool:
        run = self._runs.get(run_id)
        if not run or run.status != "waiting":
            return False
        run.approved = approve
        run.gate.set()
        return True

    # -- execution ---------------------------------------------------------- #

    def _execute(self, run: Run) -> None:
        for index, step in enumerate(run.steps):
            run.current = index
            if run.cancel.is_set():
                break
            run.results.append({"state": "running", "message": ""})
            try:
                message = self._run_step(run, step)
                if run.cancel.is_set():
                    run.results[index] = {"state": "cancelled", "message": message}
                    break
                run.results[index] = {"state": "done", "message": message}
            except _Declined:
                run.results[index] = {"state": "cancelled", "message": "You declined this step."}
                run.status = "cancelled"
                break
            except Exception as exc:
                run.results[index] = {"state": "failed", "message": str(exc)}
                run.status = "failed"
                break
        else:
            run.status = "done"
        if run.cancel.is_set() and run.status in {"running", "waiting"}:
            run.status = "cancelled"
        if run.status == "cancelled":
            while len(run.results) < len(run.steps):
                run.results.append({"state": "cancelled", "message": ""})
        self._on_event("automation", f"{run.name}: {run.status}", "ok" if run.status == "done" else run.status)

    def _run_step(self, run: Run, step: dict[str, Any]) -> str:
        kind = step["type"]
        if kind == "wait":
            end = time.time() + int(step["seconds"])
            while time.time() < end:
                if run.cancel.is_set():
                    return "Cancelled while waiting."
                time.sleep(0.2)
            return f"Waited {step['seconds']}s."
        if kind == "confirm":
            run.status = "waiting"
            run.gate.clear()
            run.gate.wait(timeout=600)
            if run.cancel.is_set():
                return "Cancelled."
            if not run.approved:
                raise _Declined()
            run.status = "running"
            run.approved = False
            return "Confirmed."
        action = self._actions.get(kind)
        if action is None:
            raise RuntimeError(f"Step type '{kind}' is not available.")
        return action(step)


class _Declined(Exception):
    pass


def steps_to_json(steps: list[dict[str, Any]]) -> str:
    return json.dumps(validate_steps(steps))


def sample_workflows() -> list[dict[str, Any]]:
    return [
        {
            "name": "Start coding session",
            "steps": [
                {"type": "open_app", "name": "VS Code"},
                {"type": "spotify_play", "query": "focus music"},
            ],
        },
        {
            "name": "Morning routine",
            "steps": [
                {"type": "open_app", "name": "Chrome"},
                {"type": "open_url", "url": "https://mail.google.com"},
                {"type": "confirm", "message": "Open Spotify and start your music?"},
                {"type": "spotify_play", "query": "relaxing music"},
            ],
        },
    ]
