"""Confirmation gate for consequential actions.

Nothing the AI (or a typed/voice command) produces can delete, overwrite, send, install or
change settings directly. Instead the action is *registered* by name with fixed arguments, a
human-readable summary is shown, and it only runs after the user clicks Confirm in the UI
(which calls ``/api/confirm`` with a one-time id). Unknown action names cannot be executed,
so a model can never smuggle in an arbitrary shell command.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import secrets
import threading
import time
from typing import Any, Callable

Executor = Callable[[dict[str, Any]], str]

# Actions that always need a human click. Used for documentation and by the UI.
CONSEQUENTIAL = (
    "delete_file",
    "overwrite_file",
    "organize_folder",
    "send_email",
    "install_software",
    "change_system_setting",
    "system_power",
)


@dataclass
class Pending:
    id: str
    action: str
    summary: str
    args: dict[str, Any]
    created: float = field(default_factory=time.time)


class ConfirmationManager:
    def __init__(self, ttl_seconds: int = 300) -> None:
        self._executors: dict[str, Executor] = {}
        self._pending: dict[str, Pending] = {}
        self._lock = threading.Lock()
        self._ttl = ttl_seconds

    def register(self, action: str, executor: Executor) -> None:
        self._executors[action] = executor

    def request(self, action: str, summary: str, args: dict[str, Any] | None = None) -> dict[str, Any]:
        if action not in self._executors:
            raise ValueError(f"Unknown action: {action}")
        pending = Pending(secrets.token_urlsafe(9), action, summary, dict(args or {}))
        with self._lock:
            self._purge()
            self._pending[pending.id] = pending
        return {
            "needs_confirmation": True,
            "confirmation_id": pending.id,
            "action": action,
            "summary": summary,
        }

    def list_pending(self) -> list[dict[str, Any]]:
        with self._lock:
            self._purge()
            return [
                {"id": p.id, "action": p.action, "summary": p.summary}
                for p in self._pending.values()
            ]

    def confirm(self, confirmation_id: str) -> tuple[bool, str]:
        with self._lock:
            self._purge()
            pending = self._pending.pop(confirmation_id, None)
        if pending is None:
            return False, "That confirmation expired or was already used."
        try:
            return True, self._executors[pending.action](pending.args)
        except Exception as exc:  # Report, never crash the server.
            return False, f"Action failed: {exc}"

    def deny(self, confirmation_id: str) -> bool:
        with self._lock:
            return self._pending.pop(confirmation_id, None) is not None

    def _purge(self) -> None:
        cutoff = time.time() - self._ttl
        for key in [k for k, v in self._pending.items() if v.created < cutoff]:
            del self._pending[key]
