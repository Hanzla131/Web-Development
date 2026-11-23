"""Tiny in-process event bus with long-polling, so the UI hears about wake words, voice state and
trigger activity without a WebSocket (the server stays plain ``http.server`` on 127.0.0.1)."""

from __future__ import annotations

from collections import deque
import threading
import time
from typing import Any


class EventBus:
    def __init__(self, keep: int = 200) -> None:
        self._events: deque[dict[str, Any]] = deque(maxlen=keep)
        self._cond = threading.Condition()
        self._next_id = 1

    def publish(self, kind: str, **data: Any) -> int:
        with self._cond:
            event = {"id": self._next_id, "type": kind, "time": time.time(), **data}
            self._next_id += 1
            self._events.append(event)
            self._cond.notify_all()
            return int(event["id"])

    @property
    def last_id(self) -> int:
        with self._cond:
            return self._next_id - 1

    def poll(self, since: int, wait: float = 0.0) -> list[dict[str, Any]]:
        """Events with id > since. Blocks up to ``wait`` seconds when there are none yet."""
        deadline = time.monotonic() + max(0.0, wait)
        with self._cond:
            while True:
                fresh = [e for e in self._events if e["id"] > since]
                if fresh or wait <= 0:
                    return fresh
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    return []
                self._cond.wait(timeout=remaining)
