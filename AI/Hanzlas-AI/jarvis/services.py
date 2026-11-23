"""Wires every feature module together and registers the confirmation-gated actions."""

from __future__ import annotations

import json
import re
import urllib.parse
import webbrowser
from typing import Any

from jarvis import email_assistant, monitor
from jarvis.automation import AutomationEngine
from jarvis.config import Config
from jarvis.files import FileManager, dirs_from_preference, full_access_from_preference
from jarvis.llm import LlmClient
from jarvis.memory import MemoryStore
from jarvis.permissions import ConfirmationManager
from jarvis.spotify import Spotify
from jarvis.system_tasks import open_app, open_folder

SITE_ALIASES = {
    "youtube": "https://www.youtube.com",
    "google": "https://www.google.com",
    "gmail": "https://mail.google.com",
    "github": "https://github.com",
    "whatsapp": "https://web.whatsapp.com",
    "linkedin": "https://www.linkedin.com",
}

SECRET_HINT = re.compile(
    r"(password|passwd|passcode|\bpin\b|api[\s_-]?key|secret|token|card\s*number|cvv|\bssn\b|private key)",
    re.IGNORECASE,
)


def safe_url(raw: str) -> str | None:
    """Return a http(s) URL or None. Accepts bare domains like 'example.com'."""
    text = raw.strip()
    alias = SITE_ALIASES.get(text.lower())
    if alias:
        return alias
    if re.search(r"\s", text):
        return None
    if not re.match(r"^[a-z][a-z0-9+.-]*://", text, flags=re.IGNORECASE):
        if not re.match(r"^[\w-]+(\.[\w-]+)+(/.*)?$", text):
            return None
        text = "https://" + text
    parsed = urllib.parse.urlparse(text)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        return None
    return text


def open_url(raw: str) -> str:
    url = safe_url(raw)
    if url is None:
        return "That does not look like a safe web address (http/https only)."
    webbrowser.open(url)
    return f"Opened {url}."


class Services:
    def __init__(self, config: Config, memory: MemoryStore, llm: LlmClient) -> None:
        self.config = config
        self.memory = memory
        self.llm = llm
        self.files = FileManager(
            lambda: dirs_from_preference(memory.get_preference("permitted_dirs")),
            config.data_dir / "trash",
            lambda: full_access_from_preference(memory.get_preference("full_access")),
        )
        self.last_opened: dict[str, str] | None = None  # file the user just opened ("explain it", "read it aloud")
        self.pending_file: dict[str, str] | None = None  # attached to the next chat reply as action buttons
        self.spotify = Spotify(config.data_dir / "spotify_token.json")
        self.confirm = ConfirmationManager()
        # v5 components - all lazy / dormant until used, so start-up stays light
        from jarvis import vision
        from jarvis.events import EventBus
        from jarvis.gamemode import GameMode
        from jarvis.headless import HeadlessBrowser
        from jarvis.triggers import TriggerEngine
        from jarvis.voice import NeuralSpeaker, WhisperTranscriber

        self.events = EventBus()
        self.captures = vision.CaptureHolder()
        self.headless = HeadlessBrowser()
        self.gamemode = GameMode(on_event=self.memory.log_activity)
        models_dir = config.models_dir or (config.data_dir / "models")
        self.transcriber = WhisperTranscriber(models_dir, config.whisper_model, config.whisper_language)
        self.speaker = NeuralSpeaker(models_dir, config.tts_engine, config.tts_voice)
        self._register_confirmed_actions()
        self.automation = AutomationEngine(self._step_actions(), on_event=self.memory.log_activity)
        self.triggers = TriggerEngine(memory, self._trigger_actions(), on_event=self._trigger_event)
        monitor.prime()
        saved = memory.get_preference("ollama_model")
        if saved:
            llm.model_override = saved

    # -- confirmation-gated executors -------------------------------------- #

    def _register_confirmed_actions(self) -> None:
        def delete_file(args: dict[str, Any]) -> str:
            target = self.files.move_to_trash(args["path"])
            self.memory.log_activity("files", f"Moved to trash: {args['path']}")
            return f"Moved to the assistant's trash folder (recoverable): {target}"

        def overwrite_file(args: dict[str, Any]) -> str:
            path = self.files.create_text_file(args["path"], args["content"], overwrite=True)
            self.memory.log_activity("files", f"Overwrote {path}")
            return f"Saved {path}."

        def organize_folder(args: dict[str, Any]) -> str:
            count = self.files.apply_organize([(a, b) for a, b in args["moves"]])
            self.memory.log_activity("files", f"Organised {count} files in {args['folder']}")
            return f"Organised {count} files. Nothing was overwritten."

        def send_email(args: dict[str, Any]) -> str:
            draft = self.memory.get_draft(int(args["draft_id"]))
            if not draft:
                raise RuntimeError("That draft no longer exists.")
            if args.get("method") == "gmail":
                result = email_assistant.send_gmail(str(draft["to_addr"]), str(draft["subject"]), str(draft["body"]))
            else:
                result = email_assistant.open_in_mail_app(
                    str(draft["to_addr"]), str(draft["subject"]), str(draft["body"])
                )
            self.memory.update_draft(int(draft["id"]), status="sent" if args.get("method") == "gmail" else "opened")
            self.memory.log_activity("email", f"{draft['subject']} -> {draft['to_addr']}")
            return result

        def system_power(args: dict[str, Any]) -> str:
            import platform
            import subprocess

            if platform.system() != "Windows":
                raise RuntimeError("Power actions are only implemented for Windows.")
            commands = {  # fixed argument lists: no user text ever reaches a shell
                "lock": ["rundll32.exe", "user32.dll,LockWorkStation"],
                "shutdown": ["shutdown", "/s", "/t", "30"],
                "restart": ["shutdown", "/r", "/t", "30"],
            }
            action = args["action"]
            subprocess.Popen(commands[action])
            self.memory.log_activity("power", action)
            if action == "lock":
                return "Locking the PC."
            return f"{action.title()} in 30 seconds. To cancel, open a terminal and run: shutdown /a"

        def close_app(args: dict[str, Any]) -> str:
            from jarvis import pc_actions

            result = pc_actions.close_processes([int(p) for p in args["pids"]])
            self.memory.log_activity("pc", f"close {args['name']}")
            return result

        def game_mode_on(args: dict[str, Any]) -> str:
            result = self.gamemode.enable(bool(args.get("include_browsers")), self.game_extra())
            self.events.publish("gamemode", **result)
            apps = ", ".join(f"{c['name']}" for c in result["closed"][:6]) or "nothing"
            return f"Game Mode on. Closed {apps}; about {result['freed_mb']} MB freed."

        def tidy_folder(args: dict[str, Any]) -> str:
            from jarvis import tidy

            return tidy.apply_tidy(self.files, [(a, b) for a, b in args["moves"]], self.config.data_dir / "tidy_logs")

        def web_read(args: dict[str, Any]) -> str:
            page = self.headless.fetch_text(args["url"], args.get("selector", ""), max_chars=4000)
            return f"{page['title']}: {page['text'][:1500]}"

        def save_trigger(args: dict[str, Any]) -> str:
            self.memory.save_trigger(args["name"], args["kind"], json.dumps(args["spec"]), json.dumps(args["action"]), int(args["cooldown"]))
            return f"Trigger '{args['name']}' saved."

        self.confirm.register("game_mode_on", game_mode_on)
        self.confirm.register("tidy_folder", tidy_folder)
        self.confirm.register("web_read", web_read)
        self.confirm.register("save_trigger", save_trigger)
        self.confirm.register("close_app", close_app)
        self.confirm.register("system_power", system_power)
        self.confirm.register("delete_file", delete_file)
        self.confirm.register("overwrite_file", overwrite_file)
        self.confirm.register("organize_folder", organize_folder)
        self.confirm.register("send_email", send_email)

    # -- workflow step implementations ------------------------------------- #

    def _step_actions(self) -> dict[str, Any]:
        def summarize(step: dict[str, Any]) -> str:
            return self.summarize_file(step["path"])

        def draft(step: dict[str, Any]) -> str:
            draft_id = self.memory.save_draft(step["to"], step["subject"], step["body"])
            return f"Draft #{draft_id} saved. Review and send it from the Email page."

        def remind(step: dict[str, Any]) -> str:
            self.memory.add_reminder(step["text"], step["at"])
            return "Reminder saved."

        return {
            "open_app": lambda s: open_app(s["name"]),
            "open_url": lambda s: open_url(s["url"]),
            "open_folder": lambda s: open_folder(s["path"]),
            "spotify_play": lambda s: self.spotify.play_query(s["query"]),
            "email_draft": draft,
            "summarize_file": summarize,
            "note": lambda s: f"Saved note #{self.memory.add_note(s['text']).id}.",
            "remind": remind,
            "web_extract": lambda st: self.headless.fetch_text(st["url"], max_chars=1500)["text"],
            "game_mode_on": lambda st: self._request_game_mode(),
            "tidy_folder": lambda st: self._request_tidy(st["path"]),
        }

    def game_extra(self) -> set[str]:
        from jarvis.gamemode import parse_extra

        return parse_extra(self.memory.get_preference("game_mode_extra"))

    def _request_game_mode(self) -> str:
        self.confirm.request("game_mode_on", "Turn on Game Mode and close safe background apps?", {"include_browsers": False})
        return "Waiting for your confirmation to start Game Mode."

    def _request_tidy(self, path: str) -> str:
        from jarvis.tidy import plan_tidy

        plan = plan_tidy(self.files, path, llm=self.llm, use_ai=False)
        if not plan.moves:
            return plan.summary()
        self.confirm.request(
            "tidy_folder", plan.summary(), {"folder": str(plan.folder), "moves": [[str(a), str(b)] for a, b in plan.moves]}
        )
        return "Waiting for your confirmation. " + plan.summary()

    def _trigger_event(self, category: str, text: str) -> None:
        self.memory.log_activity(category, text)
        self.events.publish("trigger", text=text)

    def _trigger_actions(self) -> dict[str, Any]:
        def notify(a: dict[str, Any]) -> str:
            self.events.publish("notify", text=a["text"])
            return "notified"

        def speak(a: dict[str, Any]) -> str:
            from jarvis.voice import speak_text

            speak_text(a["text"])
            return "spoken"

        def run_workflow(a: dict[str, Any]) -> str:
            wf = self.memory.get_workflow(int(a["id"]))
            if not wf:
                raise RuntimeError("Workflow no longer exists.")
            self.automation.start(str(wf["name"]), json.loads(str(wf["steps"])))
            return f"started workflow {wf['name']}"

        def game_on(a: dict[str, Any]) -> str:  # unattended on purpose: the user approved it when saving the trigger
            result = self.gamemode.enable(bool(a.get("include_browsers")), self.game_extra())
            self.events.publish("gamemode", **result)
            return f"closed {sum(c['count'] for c in result['closed'])} processes, ~{result['freed_mb']} MB freed"

        return {
            "game_mode_on": game_on,
            "game_mode_off": lambda a: str(self.gamemode.disable()) and "game mode off",
            "notify": notify,
            "speak": speak,
            "open_app": lambda a: open_app(a["name"]),
            "open_url": lambda a: open_url(a["url"]),
            "run_workflow": run_workflow,
            "tidy_folder": lambda a: self._request_tidy(a["path"]),
            "note": lambda a: f"note #{self.memory.add_note(a['text']).id}",
        }

    # -- shared helpers ----------------------------------------------------- #

    def summarize_file(self, raw_path: str) -> str:
        text = self.files.read_text(raw_path, max_chars=9000)
        if not text.strip():
            return "That file has no readable text."
        prompt = (
            "Summarise the following document in a short paragraph and 3-5 bullet points.\n\n"
            f"---\n{text}\n---"
        )
        return self.llm.chat_with_history([{"role": "user", "content": prompt}])

    def context_messages(self, conversation_id: int, limit: int = 12) -> list[dict[str, str]]:
        """Chat history plus saved instructions/notes as extra context (never secrets)."""
        messages = [
            {"role": m["role"], "content": m["content"]}
            for m in self.memory.get_messages(conversation_id, limit=limit)
            if m["role"] in {"user", "assistant"}
        ]
        saved = [n for n in self.memory.list_notes()[:8] if not SECRET_HINT.search(n.body)]
        if saved:
            facts = "\n".join(f"- {n.body}" for n in saved)
            messages.insert(
                0,
                {
                    "role": "system",
                    "content": "Things the user asked you to remember (use only when relevant):\n" + facts,
                },
            )
        return messages

    def open_anything(self, target: str) -> tuple[str, dict[str, str] | None]:
        """'open <name>': website → known app → file/folder anywhere permitted → app by name."""
        from jarvis.files import FileAccessError
        from jarvis.system_tasks import WINDOWS_APP_ALIASES

        name = target.strip().strip("\"'")
        low = name.lower()
        if low in SITE_ALIASES:
            return open_url(name), None
        if low in WINDOWS_APP_ALIASES:
            return open_app(name), None
        # An explicit path typed or spoken?
        explicit = re.match(r"^[a-zA-Z]:[\\/]", name) or name.startswith(("\\\\", "~"))
        try:
            if explicit:
                path = self.files.check(name)
                self.files.open(str(path))
                self.last_opened = {"path": str(path), "name": path.name, "folder": "1" if path.is_dir() else ""}
                return f"Opened {path}.", self.last_opened
            best, others = self.files.find_best(name)
        except FileAccessError as exc:
            return str(exc), None
        if best is not None:
            try:
                self.files.open(best["path"])
            except (OSError, FileAccessError) as exc:
                return f"I found {best['path']} but could not open it: {exc}", None
            self.last_opened = {"path": best["path"], "name": best["name"], "folder": "1" if best["folder"] else ""}
            self.memory.log_activity("files", f"opened {best['path']}")
            extra = ""
            if others:
                extra = "\n\nOther matches:\n" + "\n".join(f"• {o['path']}" for o in others)
            kind = "folder" if best["folder"] else "file"
            return f"Opened {kind}: {best['path']}{extra}", self.last_opened
        if safe_url(name) and "." in name and " " not in name:
            return open_url(name), None
        return open_app(name), None

    def settings(self) -> dict[str, Any]:
        prefs = self.memory.all_preferences()
        dirs = dirs_from_preference(prefs.get("permitted_dirs"))
        return {"preferences": prefs, "permitted_dirs": dirs, "full_access": self.files.full_access}

    def set_permitted_dirs(self, dirs: list[str]) -> None:
        self.memory.set_preference("permitted_dirs", json.dumps(dirs))
