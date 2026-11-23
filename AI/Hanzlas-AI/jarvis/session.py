"""A complete hands-free voice turn: hear -> think (agent) -> speak. Used by the wake word, the
orb button and the Spotlight microphone, so they all behave the same way."""

from __future__ import annotations

import threading
from typing import Any

from jarvis.voice import Listener, speak_text, stop_speaking


class VoiceSession:
    def __init__(self, services: Any, assistant: Any, listener: Listener) -> None:
        self.s = services
        self.assistant = assistant
        self.listener = listener
        self._busy = threading.Lock()
        self.state = "idle"

    def _set(self, state: str, **data: Any) -> None:
        self.state = state
        self.s.events.publish("voice_state", state=state, **data)

    def run_turn(self, spoken_reply: bool = True) -> dict[str, str]:
        """Blocking. Safe to call from any thread; overlapping calls are refused."""
        if not self._busy.acquire(blocking=False):
            return {"error": "Already listening."}
        try:
            stop_speaking()
            self._set("listening")
            heard = self.listener.listen(timeout=6, phrase_time_limit=12)
            if not heard.text:
                self._set("idle", error=heard.error or "")
                return {"error": heard.error or "I did not catch that."}
            self.s.events.publish("heard", text=heard.text)
            self._set("thinking")
            reply = self.assistant.handle(heard.text)
            self.s.events.publish("reply", text=reply, heard=heard.text)
            if spoken_reply:
                self._set("speaking")
                speak_text(reply, wait=True)
            self._set("idle")
            return {"heard": heard.text, "reply": reply}
        except Exception as exc:
            self._set("idle", error=str(exc))
            return {"error": str(exc)}
        finally:
            self._busy.release()
