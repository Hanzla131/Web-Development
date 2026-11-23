"""JSON API used by the dashboard. Kept separate from web.py so the original endpoints
(`/api/command`, `/api/listen`, `/api/speak`, `/health`) stay exactly as they were."""

from __future__ import annotations

import json
from typing import Any, Callable, Iterator

from jarvis import email_assistant, monitor
from jarvis.assistant import Assistant
from jarvis.automation import STEP_TYPES, sample_workflows, steps_to_json
from jarvis.files import FileAccessError
from jarvis.services import Services, open_url
from jarvis.spotify import SpotifyError
from jarvis.system_tasks import list_apps, open_app, open_folder
from jarvis.voice import list_microphones, stop_speaking

# Preference keys the UI may store. Anything else is rejected.
ALLOWED_PREFS = {
    "theme", "accent", "sidebar_collapsed", "voice_replies", "mic_index", "ollama_model",
    "user_name", "speech_rate", "text_voice_mode", "voice_engine", "reply_mode", "full_access",
    "wake_word", "game_mode_extra", "game_mode_browsers", "orb_style",
}


class ApiError(Exception):
    def __init__(self, message: str, status: int = 400) -> None:
        super().__init__(message)
        self.status = status


def _int(value: Any, name: str) -> int:
    try:
        return int(value)
    except (TypeError, ValueError) as exc:
        raise ApiError(f"{name} must be a number.") from exc


def _text(body: dict, key: str, max_len: int = 5000, required: bool = True) -> str:
    value = str(body.get(key, "")).strip()
    if required and not value:
        raise ApiError(f"'{key}' is required.")
    return value[:max_len]


class Api:
    def __init__(self, assistant: Assistant, listener: Any) -> None:
        self.assistant = assistant
        self.listener = listener
        self.s: Services = assistant.services  # type: ignore[assignment]
        self.voice: Any = None
        self.wake: Any = None
        from jarvis.agent import Agent
        from jarvis.agent_tools import build_tools

        self.agent = Agent(self.s.llm, build_tools(self.s))
        self._agent_ok = True  # flips to False once the chosen model turns out to lack tool support

    # -- voice / wake word ------------------------------------------------------ #

    def attach_voice(self, voice: Any) -> None:
        self.voice = voice

    def apply_wake_word(self) -> None:
        """Start or stop the background wake-word listener according to the saved setting."""
        from jarvis.voice import WakeWordService

        s, cfg = self.s, self.s.config
        saved = s.memory.get_preference("wake_word")
        wanted = (saved == "1") if saved in ("0", "1") else cfg.wake_word_enabled
        if not wanted:
            self.stop_wake_word()
            return
        if self.wake is None:
            self.wake = WakeWordService(
                cfg.models_dir or (cfg.data_dir / "models"), self._on_wake, s.transcriber,
                cfg.wake_word_phrase, cfg.wake_word_threshold, lambda: self.listener.device,
            )
        if self.voice is not None:
            self.wake.start()

    def stop_wake_word(self) -> None:
        if self.wake is not None:
            self.wake.stop()

    def _on_wake(self) -> None:
        self.s.events.publish("wake", text="Wake word heard")
        if self.voice is not None:
            self.voice.run_turn(spoken_reply=True)

    # ------------------------------------------------------------------ GET -- #

    def get(self, path: str, query: dict[str, str]) -> Any:
        s = self.s
        if path == "/api/status":
            ai = s.llm.status()
            return {
                "ai": ai,
                "voice": {"available": self.listener.available, "error": self.listener.error},
                "system": monitor.snapshot(),
                "spotify": s.spotify.status(),
                "email": email_assistant.status(),
                "pending": s.confirm.list_pending(),
                "full_access": s.files.full_access,
                "voice_stack": self._voice_stack(),
                "gamemode": s.gamemode.status(),
            }
        if path == "/api/events":
            since = _int(query.get("since", 0), "since")
            wait = min(25.0, max(0.0, float(query.get("wait", 0) or 0)))
            return {"events": s.events.poll(since, wait), "last": s.events.last_id}
        if path == "/api/voice/level":
            return {"level": round(self.listener.level, 3), "state": self.voice.state if self.voice else "idle"}
        if path == "/api/voice/stack":
            return self._voice_stack()
        if path == "/api/triggers":
            return self._list_triggers()
        if path == "/api/gamemode":
            from jarvis.gamemode import free_ram_snapshot

            return {**s.gamemode.status(), "ram": free_ram_snapshot(), "extra": sorted(s.game_extra())}
        if path == "/api/gamemode/scan":
            found = s.gamemode.scan(include_browsers=query.get("browsers") == "1", extra=s.game_extra())
            return {"items": [c.public() for c in found], "total_mb": round(sum(c.memory_mb for c in found))}
        if path == "/api/headless/status":
            return s.headless.status()
        if path == "/api/vision/status":
            return {"model": s.llm.resolve_vision_model(), "captured": s.captures.peek()}
        if path == "/api/system":
            sort = "cpu" if query.get("sort") == "cpu" else "memory"
            return monitor.snapshot(include_processes=query.get("processes") == "1", sort=sort)
        if path == "/api/models":
            return s.llm.status()
        if path == "/api/settings":
            return s.settings()
        if path == "/api/activity":
            return {"items": s.memory.list_activity(limit=_int(query.get("limit", 30), "limit"))}
        if path == "/api/conversations":
            return {"items": s.memory.list_conversations()}
        if path == "/api/conversation":
            return {"messages": s.memory.get_messages(_int(query.get("id"), "id"))}
        if path == "/api/memory":
            return {
                "preferences": s.memory.all_preferences(),
                "notes": [n.__dict__ for n in s.memory.list_notes()],
                "reminders": [r.__dict__ for r in s.memory.list_reminders(include_done=True)],
                "activity": s.memory.list_activity(limit=100),
                "conversations": s.memory.list_conversations(),
            }
        if path == "/api/confirmations":
            return {"items": s.confirm.list_pending()}
        if path == "/api/mics":
            return {"items": list_microphones()}
        if path == "/api/apps":
            return {"text": list_apps(limit=400)}
        if path == "/api/files/dirs":
            return {"dirs": [str(p) for p in s.files.permitted_dirs()]}
        if path == "/api/files/list":
            try:
                return {"items": s.files.list_dir(query.get("path") or str(next(iter(s.files.permitted_dirs()), "")))}
            except (FileAccessError, StopIteration) as exc:
                raise ApiError(str(exc), 403) from exc
        if path == "/api/files/search":
            return {"items": s.files.search(query.get("q", ""))}
        if path == "/api/spotify/status":
            return s.spotify.status()
        if path == "/api/spotify/now":
            try:
                return {"now": s.spotify.now_playing()}
            except SpotifyError as exc:
                return {"now": None, "error": str(exc)}
        if path == "/api/spotify/search":
            try:
                return {"items": s.spotify.search(query.get("q", ""), query.get("kind", "track"))}
            except SpotifyError as exc:
                raise ApiError(str(exc), 409) from exc
        if path == "/api/email/status":
            return email_assistant.status()
        if path == "/api/email/drafts":
            return {"items": s.memory.list_drafts()}
        if path == "/api/email/inbox":
            try:
                return {"items": email_assistant.fetch_inbox(query.get("q", ""))}
            except Exception as exc:
                raise ApiError(f"Could not read the inbox: {exc}", 409) from exc
        if path == "/api/automation/steps":
            return {"types": {k: {"label": v[0], "fields": list(v[1])} for k, v in STEP_TYPES.items()}}
        if path == "/api/automation/workflows":
            items = s.memory.list_workflows()
            for item in items:
                item["steps"] = json.loads(item["steps"])
            return {"items": items, "samples": sample_workflows()}
        if path == "/api/automation/runs":
            return {"items": s.automation.list()}
        raise ApiError("Not found.", 404)

    # ----------------------------------------------------------------- POST -- #

    def post(self, path: str, body: dict[str, Any]) -> Any:
        s = self.s
        if path == "/api/settings":
            changed: dict[str, str] = {}
            for key, value in body.items():
                if key == "permitted_dirs":
                    if not isinstance(value, list):
                        raise ApiError("permitted_dirs must be a list.")
                    s.set_permitted_dirs([str(v) for v in value][:30])
                elif key in ALLOWED_PREFS:
                    s.memory.set_preference(key, str(value)[:200])
                    changed[key] = str(value)[:200]
                    if key == "ollama_model":
                        s.llm.model_override = str(value) or None
                    if key == "wake_word":
                        self.apply_wake_word()
                else:
                    raise ApiError(f"Unknown setting: {key}")
            return {"ok": True}
        if path == "/api/model":
            name = _text(body, "model", 120)
            installed = s.llm.ollama_models()
            if installed is None:
                raise ApiError("Ollama is not running.", 409)
            if name not in installed:
                raise ApiError(f"{name} is not installed in Ollama.", 404)
            s.llm.model_override = name
            s.memory.set_preference("ollama_model", name)
            return {"ok": True, "model": name}
        if path == "/api/voice/turn":
            if self.voice is None:
                raise ApiError("Voice is not ready.", 503)
            result = self.voice.run_turn(spoken_reply=bool(body.get("speak", True)))
            if "error" in result:
                raise ApiError(result["error"], 422)
            return result
        if path == "/api/wake":
            s.memory.set_preference("wake_word", "1" if body.get("enabled") else "0")
            self.apply_wake_word()
            return {"ok": True, "wake": self.wake.status() if self.wake else None}
        if path == "/api/vision/ask":
            from jarvis import vision

            question = _text(body, "question", 600, required=False)
            image = s.captures.take() if body.get("use_capture") else None
            try:
                answer = vision.analyze(s.llm, question, image=image, active_window=bool(body.get("active_window")))
            except (vision.VisionError, RuntimeError) as exc:
                raise ApiError(str(exc), 409) from exc
            s.memory.log_activity("vision", (question or "screen")[:80])
            return {"answer": answer}
        if path == "/api/vision/clear":
            s.captures.clear()
            return {"ok": True}
        if path == "/api/gamemode/enable":
            try:
                result = s.gamemode.enable(bool(body.get("include_browsers")), s.game_extra())
            except RuntimeError as exc:
                raise ApiError(str(exc), 409) from exc
            s.events.publish("gamemode", **result)
            return result
        if path == "/api/gamemode/disable":
            return s.gamemode.disable(restore=bool(body.get("restore")))
        if path == "/api/tidy/plan":
            from jarvis.files import FileAccessError
            from jarvis.tidy import plan_tidy

            try:
                plan = plan_tidy(s.files, _text(body, "path", 500), llm=s.llm, use_ai=bool(body.get("use_ai")))
            except FileAccessError as exc:
                raise ApiError(str(exc), 403) from exc
            return {"summary": plan.summary(), "count": len(plan.moves), "counts": plan.counts,
                    "sample": [[a.name, b.parent.name] for a, b in plan.moves[:12]]}
        if path == "/api/tidy/apply":
            from jarvis.files import FileAccessError
            from jarvis.tidy import apply_tidy, plan_tidy

            try:  # re-plan on the server: the browser never supplies file paths to move
                plan = plan_tidy(s.files, _text(body, "path", 500), llm=s.llm, use_ai=bool(body.get("use_ai")))
                message = apply_tidy(s.files, [(str(a), str(b)) for a, b in plan.moves], s.config.data_dir / "tidy_logs") if plan.moves else plan.summary()
            except FileAccessError as exc:
                raise ApiError(str(exc), 403) from exc
            s.memory.log_activity("files", message[:100])
            return {"message": message}
        if path == "/api/tidy/undo":
            from jarvis.tidy import undo_last_tidy

            return {"message": undo_last_tidy(s.files, s.config.data_dir / "tidy_logs")}
        if path == "/api/web/read":
            from jarvis.headless import HeadlessError

            try:
                return s.headless.fetch_text(_text(body, "url", 1000), str(body.get("selector", ""))[:200], max_chars=5000)
            except HeadlessError as exc:
                raise ApiError(str(exc), 409) from exc
        if path == "/api/triggers/save":
            return self._save_trigger(body)
        if path == "/api/triggers/toggle":
            return {"ok": s.memory.set_trigger_enabled(_int(body.get("id"), "id"), bool(body.get("enabled")))}
        if path == "/api/triggers/delete":
            return {"ok": s.memory.delete_trigger(_int(body.get("id"), "id"))}
        if path == "/api/triggers/test":
            try:
                return {"result": s.triggers.run_now(_int(body.get("id"), "id"))}
            except ValueError as exc:
                raise ApiError(str(exc), 404) from exc
        if path == "/api/speak/stop":
            stop_speaking()
            return {"ok": True}
        if path == "/api/transcribe":
            # Listen on the PC microphone and return only the text (the UI then sends it to chat).
            from jarvis.voice import NO_SPEECH

            if not self.listener.available:
                raise ApiError(self.listener.error or "Microphone input is unavailable.", 503)
            heard = self.listener.listen(timeout=6, phrase_time_limit=10)
            if heard.error == NO_SPEECH:
                raise ApiError("I did not hear anything. Check your microphone and try again.", 422)
            if heard.error:
                raise ApiError(heard.error, 422)
            return {"text": heard.text.strip()}
        if path == "/api/mic":
            index = body.get("index")
            value = "" if index in (None, "", "default") else str(_int(index, "index"))
            s.memory.set_preference("mic_index", value)
            self.listener.set_device(int(value) if value else None)
            return {"ok": True}
        if path == "/api/confirm":
            cid = _text(body, "id", 80)
            if body.get("approve"):
                ok, message = s.confirm.confirm(cid)
                return {"ok": ok, "message": message}
            return {"ok": s.confirm.deny(cid), "message": "Cancelled."}
        if path == "/api/conversation/new":
            return {"id": s.memory.create_conversation(_text(body, "title", 80, required=False) or "New chat")}
        if path == "/api/conversation/delete":
            return {"ok": s.memory.delete_conversation(_int(body.get("id"), "id"))}
        if path == "/api/conversation/rename":
            return {"ok": s.memory.rename_conversation(_int(body.get("id"), "id"), _text(body, "title", 80))}
        # memory
        if path == "/api/memory/note":
            from jarvis.services import SECRET_HINT

            text = _text(body, "body", 2000)
            if SECRET_HINT.search(text):
                raise ApiError("That looks like a password or secret. I will not store it.")
            kind = "instruction" if body.get("kind") == "instruction" else "note"
            return {"id": s.memory.add_note(text, kind).id}
        if path == "/api/memory/note/update":
            return {"ok": s.memory.update_note(_int(body.get("id"), "id"), _text(body, "body", 2000))}
        if path == "/api/memory/note/delete":
            return {"ok": s.memory.delete_note(_int(body.get("id"), "id"))}
        if path == "/api/memory/reminder/done":
            return {"ok": s.memory.mark_reminder_done(_int(body.get("id"), "id"))}
        if path == "/api/memory/pref/delete":
            return {"ok": s.memory.delete_preference(_text(body, "key", 80))}
        if path == "/api/memory/activity/clear":
            s.memory.clear_activity()
            return {"ok": True}
        if path == "/api/memory/wipe":
            if body.get("confirm") != "DELETE":
                raise ApiError("Type DELETE to confirm.")
            s.memory.wipe_all()
            return {"ok": True}
        # pc control
        if path == "/api/pc/open_app":
            s.memory.log_activity("open", _text(body, "name", 120))
            return {"message": open_app(_text(body, "name", 120))}
        if path == "/api/pc/open_url":
            s.memory.log_activity("open", _text(body, "url", 500))
            return {"message": open_url(_text(body, "url", 500))}
        if path == "/api/pc/search_web":
            from jarvis.system_tasks import search_web

            s.memory.log_activity("open", f"web search: {_text(body, 'query', 200)}")
            return {"message": search_web(_text(body, "query", 200))}
        if path == "/api/pc/power":
            action = _text(body, "action", 20)
            if action not in {"lock", "shutdown", "restart"}:
                raise ApiError("Unknown power action.")
            labels = {"lock": "Lock this PC now?", "shutdown": "Shut down this PC in 30 seconds?",
                      "restart": "Restart this PC in 30 seconds?"}
            return s.confirm.request("system_power", labels[action], {"action": action})
        if path == "/api/pc/end_task":
            from jarvis import pc_actions

            pid = _int(body.get("pid"), "pid")
            name = _text(body, "name", 120)
            live = [p for p in pc_actions.find_processes(name) if p["pid"] == pid]
            if not live:
                raise ApiError("That process cannot be closed from here (protected or already gone).", 404)
            return s.confirm.request("close_app", f"End task {name} (PID {pid})? Unsaved work in it may be lost.",
                                     {"pids": [pid], "name": name})
        if path == "/api/pc/tool":
            from jarvis import pc_actions

            key = _text(body, "tool", 30)
            try:
                message = pc_actions.open_windows_tool(key)
            except (ValueError, RuntimeError) as exc:
                raise ApiError(str(exc)) from exc
            s.memory.log_activity("open", message)
            return {"message": message}
        if path == "/api/pc/open_folder":
            return {"message": open_folder(_text(body, "path", 500))}
        # files
        if path.startswith("/api/files/"):
            return self._files_post(path, body)
        # spotify
        if path.startswith("/api/spotify/"):
            return self._spotify_post(path, body)
        # email
        if path.startswith("/api/email/"):
            return self._email_post(path, body)
        # automation
        if path.startswith("/api/automation/"):
            return self._automation_post(path, body)
        raise ApiError("Not found.", 404)

    # ------------------------------------------------------------- sub-areas -- #

    def _files_post(self, path: str, body: dict[str, Any]) -> Any:
        s = self.s
        try:
            if path == "/api/files/read":
                return {"text": s.files.read_text(_text(body, "path", 1000))}
            if path == "/api/files/summarize":
                s.memory.log_activity("files", f"summarize {body.get('path', '')}")
                return {"text": s.summarize_file(_text(body, "path", 1000))}
            if path == "/api/files/open":
                s.files.open(_text(body, "path", 1000))
                return {"ok": True}
            if path == "/api/files/create_folder":
                return {"path": str(s.files.create_folder(_text(body, "path", 1000)))}
            if path == "/api/files/create":
                target = _text(body, "path", 1000)
                content = str(body.get("content", ""))[:200000]
                try:
                    return {"path": str(s.files.create_text_file(target, content))}
                except FileExistsError:
                    return s.confirm.request(
                        "overwrite_file", f"Overwrite existing file {target}?", {"path": target, "content": content}
                    )
            if path == "/api/files/rename":
                return {"path": str(s.files.rename(_text(body, "path", 1000), _text(body, "name", 255)))}
            if path == "/api/files/delete":
                target = str(s.files.check(_text(body, "path", 1000)))
                return s.confirm.request("delete_file", f"Move to trash: {target}", {"path": target})
            if path == "/api/files/organize":
                folder = str(s.files.check(_text(body, "path", 1000)))
                moves = s.files.plan_organize(folder)
                if not moves:
                    return {"message": "Nothing to organise in that folder."}
                preview = "\n".join(f"{a.name} → {b.parent.name}/" for a, b in moves[:15])
                more = f"\n…and {len(moves) - 15} more" if len(moves) > 15 else ""
                result = s.confirm.request(
                    "organize_folder",
                    f"Organise {len(moves)} files in {folder} into sub-folders?\n{preview}{more}",
                    {"folder": folder, "moves": [[str(a), str(b)] for a, b in moves]},
                )
                return result
            if path == "/api/files/duplicates":
                return {"groups": s.files.find_duplicates(_text(body, "path", 1000))}
        except FileAccessError as exc:
            raise ApiError(str(exc), 403) from exc
        except FileExistsError as exc:
            raise ApiError(f"Already exists: {exc}", 409) from exc
        raise ApiError("Not found.", 404)

    def _spotify_post(self, path: str, body: dict[str, Any]) -> Any:
        sp = self.s.spotify
        try:
            if path == "/api/spotify/launch":
                return {"message": sp.launch()}
            if path == "/api/spotify/login":
                return {"url": sp.begin_login()}
            if path == "/api/spotify/disconnect":
                sp.disconnect()
                return {"ok": True}
            if path == "/api/spotify/play":
                query = _text(body, "query", 200, required=False)
                uri = _text(body, "uri", 200, required=False)
                if uri:
                    sp.play(uri)
                    return {"message": "Playing."}
                return {"message": sp.play_query(query or "relaxing music")}
            if path == "/api/spotify/search_desktop":
                return {"message": sp.open_search(_text(body, "query", 200))}
            if path == "/api/spotify/control":
                action = _text(body, "action", 30)
                if sp.status()["api_connected"] and action in {"play", "pause", "next", "previous"}:
                    sp.command(action)
                elif action == "volume" and sp.status()["api_connected"]:
                    sp.command("volume", _int(body.get("value"), "value"))
                else:
                    sp.media_key({"previous": "previous"}.get(action, action))
                return {"ok": True}
        except SpotifyError as exc:
            raise ApiError(str(exc), 409) from exc
        raise ApiError("Not found.", 404)

    def _email_post(self, path: str, body: dict[str, Any]) -> Any:
        s = self.s
        if path == "/api/email/compose":
            from jarvis.intents import draft_email

            request = _text(body, "request", 1500)
            reply = draft_email(s, request)
            return {"message": reply, "drafts": s.memory.list_drafts()}
        if path == "/api/email/reply":
            original = _text(body, "original", 6000)
            instruction = _text(body, "instruction", 500, required=False) or "Write a short, professional reply."
            prompt = (
                f"{instruction}\n\nReply to this email. First line 'Subject: Re: ...', blank line, then the body. "
                f"Do not invent facts.\n\n---\n{original}\n---"
            )
            text = s.llm.chat_with_history([{"role": "user", "content": prompt}])
            subject, content = email_assistant.parse_ai_draft(text)
            draft_id = s.memory.save_draft(_text(body, "to", 200, required=False), subject or "Re:", content)
            return {"id": draft_id, "subject": subject, "body": content}
        if path == "/api/email/summarize":
            text = _text(body, "text", 8000)
            return {"text": s.llm.chat_with_history([{"role": "user", "content": f"Summarise this email conversation in 3-4 bullets and list any action items:\n\n{text}"}])}
        if path == "/api/email/draft":
            draft_id = s.memory.save_draft(
                _text(body, "to", 200, required=False), _text(body, "subject", 300, required=False), _text(body, "body", 20000, required=False)
            )
            return {"id": draft_id}
        if path == "/api/email/draft/update":
            fields = {k: str(body.get(k, ""))[:20000] for k in ("to_addr", "subject", "body") if k in body}
            return {"ok": s.memory.update_draft(_int(body.get("id"), "id"), **fields)}
        if path == "/api/email/draft/delete":
            return {"ok": s.memory.delete_draft(_int(body.get("id"), "id"))}
        if path == "/api/email/send":
            draft = s.memory.get_draft(_int(body.get("id"), "id"))
            if not draft:
                raise ApiError("Draft not found.", 404)
            if not email_assistant.valid_address(str(draft["to_addr"])):
                raise ApiError("Add a valid recipient address before sending.")
            method = "gmail" if email_assistant.gmail_configured() and body.get("method") != "mailto" else "mailto"
            where = "send it directly with Gmail" if method == "gmail" else "open it in your mail app"
            return s.confirm.request(
                "send_email",
                f"Email to {draft['to_addr']}\nSubject: {draft['subject']}\n\n{draft['body']}\n\n→ This will {where}.",
                {"draft_id": draft["id"], "method": method},
            )
        raise ApiError("Not found.", 404)

    def _automation_post(self, path: str, body: dict[str, Any]) -> Any:
        s = self.s
        try:
            if path == "/api/automation/save":
                name = _text(body, "name", 80)
                return {"id": s.memory.save_workflow(name, steps_to_json(body.get("steps")))}
            if path == "/api/automation/delete":
                return {"ok": s.memory.delete_workflow(_int(body.get("id"), "id"))}
            if path == "/api/automation/run":
                if body.get("steps") is not None:
                    name, steps = _text(body, "name", 80, required=False) or "Ad-hoc workflow", body["steps"]
                else:
                    wf = s.memory.get_workflow(_int(body.get("id"), "id"))
                    if not wf:
                        raise ApiError("Workflow not found.", 404)
                    name, steps = str(wf["name"]), json.loads(wf["steps"])
                run = s.automation.start(name, steps)
                s.memory.log_activity("automation", f"started {name}")
                return {"run": run.public()}
            if path == "/api/automation/cancel":
                return {"ok": s.automation.cancel(_int(body.get("id"), "id"))}
            if path == "/api/automation/respond":
                return {"ok": s.automation.respond(_int(body.get("id"), "id"), bool(body.get("approve")))}
        except ValueError as exc:
            raise ApiError(str(exc)) from exc
        raise ApiError("Not found.", 404)

    # ------------------------------------------------------------ streaming -- #

    def _voice_stack(self) -> dict[str, Any]:
        s = self.s
        return {
            "recognition": self.listener.recognition,
            "whisper_model": s.transcriber.model_name,
            "whisper_loaded": s.transcriber.loaded,
            "whisper_hint": s.transcriber.unavailable_reason,
            "tts": s.speaker.describe(),
            "wake": self.wake.status() if self.wake else {"running": False, "backend": None, "phrase": s.config.wake_word_phrase, "error": None},
            "state": self.voice.state if self.voice else "idle",
        }

    def _list_triggers(self) -> dict[str, Any]:
        from jarvis import triggers as trig

        items = []
        for row in self.s.memory.list_triggers():
            spec, action = json.loads(row["spec"]), json.loads(row["action"])
            items.append({**row, "spec": spec, "action": action, "text": trig.describe(row["kind"], spec, action)})
        return {
            "items": items,
            "metrics": trig.METRICS,
            "actions": {k: {"label": v[0], "fields": list(v[1])} for k, v in trig.ACTION_TYPES.items()},
        }

    def _save_trigger(self, body: dict[str, Any]) -> dict[str, Any]:
        from jarvis import triggers as trig

        name = _text(body, "name", 80)
        try:
            spec, action, cooldown = trig.validate_trigger(
                str(body.get("kind", "")), body.get("spec"), body.get("action"), body.get("cooldown", 600)
            )
        except (ValueError, TypeError) as exc:
            raise ApiError(str(exc)) from exc
        kind = str(body["kind"])
        args = {"name": name, "kind": kind, "spec": spec, "action": action, "cooldown": cooldown}
        if action["type"] in trig.UNATTENDED_DESTRUCTIVE:
            # This rule will close apps with nobody watching, so the user must approve it explicitly.
            return self.s.confirm.request(
                "save_trigger", f"Save “{name}”: {trig.describe(kind, spec, action)}. It will run without asking each time.", args
            )
        self.s.memory.save_trigger(name, kind, json.dumps(spec), json.dumps(action), cooldown)
        return {"ok": True, "needs_confirmation": False}

    def chat_stream(self, body: dict[str, Any]) -> Iterator[dict[str, Any]]:
        """Yield events: {"type": "meta"|"token"|"final"|"error", ...}."""
        s = self.s
        text = _text(body, "message", 6000)
        reply_mode = str(body.get("reply_mode", "auto"))
        s.pending_file = None
        conv_id = body.get("conversation_id")
        conv_id = int(conv_id) if conv_id not in (None, "", 0) else s.memory.create_conversation(text[:60])
        yield {"type": "meta", "conversation_id": conv_id}
        s.memory.add_message(conv_id, "user", text)

        # 1) commands / PC actions are handled by the assistant router (not the model)
        reply = self._try_command(text)
        if reply is not None:
            s.memory.add_message(conv_id, "assistant", reply)
            event: dict[str, Any] = {"type": "final", "text": reply, "source": "command"}
            if s.pending_file:
                event["file"] = s.pending_file
                s.pending_file = None
            yield event
            return

        # 2) otherwise stream from the local model, with history and memory as context
        collected: list[str] = []
        try:
            history = s.context_messages(conv_id)
            if reply_mode == "voice":
                history.insert(0, {"role": "system", "content": "The user will hear this spoken aloud: answer in one to three short plain sentences, no markdown, lists or code."})
            used_agent = False
            if self._agent_ok and reply_mode != "voice_plain" and s.llm.ollama_models():
                for event in self.agent.run(history):
                    if event["type"] == "unsupported":
                        self._agent_ok = False  # this model cannot take tools: use plain chat from now on
                        break
                    used_agent = True
                    if event["type"] == "token":
                        collected.append(event["text"])
                    yield event
                else:
                    used_agent = True
            if not used_agent or (not self._agent_ok and not collected):
                for chunk in s.llm.stream_chat(history):
                    collected.append(chunk)
                    yield {"type": "token", "text": chunk}
        except RuntimeError as exc:
            if s.llm.config.api_key and s.llm.ollama_models() is None:
                answer = s.llm.complete(text)
                s.memory.add_message(conv_id, "assistant", answer)
                yield {"type": "final", "text": answer, "source": "openai"}
                return
            yield {"type": "error", "text": str(exc)}
            return
        answer = "".join(collected).strip()
        if answer:
            s.memory.add_message(conv_id, "assistant", answer)
            s.memory.log_activity("chat", text[:80])
        yield {"type": "done", "text": answer}

    def _try_command(self, text: str) -> str | None:
        """Run the rule-based/intent router without falling through to the model."""
        from jarvis.assistant import Assistant
        from jarvis.intents import route

        probe = text.strip()
        low = probe.lower()
        # The Assistant's fixed commands (help, notes, remind...) first.
        fixed_prefixes = (
            "help", "capabilities", "what can you do", "status", "apps", "list apps", "open app ", "launch ",
            "search web for ", "google ", "time", "what time is it", "date", "battery",
            "files", "list files", "remember ", "notes", "forget ", "remind me to ", "reminders", "done ",
        )
        if low == "?" or any(low == p.strip() or low.startswith(p) for p in fixed_prefixes if p.endswith(" ")) or low in {
            p for p in fixed_prefixes if not p.endswith(" ")
        }:
            return Assistant.handle(self.assistant, probe)
        return route(self.s, probe)
