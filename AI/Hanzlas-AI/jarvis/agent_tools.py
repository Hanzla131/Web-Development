"""The typed tools the local model may call. Each one wraps an existing, already-guarded feature."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from jarvis import monitor, vision
from jarvis.agent import AgentContext, Tool, host_of
from jarvis.files import FileAccessError
from jarvis.spotify import SpotifyError
from jarvis.system_tasks import open_app


def _note_taint(ctx: AgentContext, summary: str) -> str:
    return summary + ("\n(Requested after reading web/screen/file content - check it is what you wanted.)" if ctx.tainted else "")


def build_tools(s: Any) -> list[Tool]:
    """``s`` is the Services object."""

    def open_anything(a: dict, ctx: AgentContext) -> str:
        text, _info = s.open_anything(a["target"])
        return text

    def open_application(a: dict, ctx: AgentContext) -> str:
        return open_app(a["name"])

    def open_website(a: dict, ctx: AgentContext) -> str:
        from jarvis.services import open_url

        return open_url(a["url"])

    def search_files(a: dict, ctx: AgentContext) -> str:
        hits = s.files.search(a["query"], limit=8)
        return "\n".join(f"{'[folder] ' if h['folder'] else ''}{h['path']}" for h in hits) or "No matching files."

    def read_file(a: dict, ctx: AgentContext) -> str:
        path = a["path"]
        if path in {"@last", "last", "this", "it"}:
            if not s.last_opened:
                return "No file has been opened in this session. Ask the user which file."
            path = s.last_opened["path"]
        try:
            return s.files.read_text(path, max_chars=6000)
        except FileAccessError as exc:
            return str(exc)

    def analyze_screen(a: dict, ctx: AgentContext) -> str:
        return vision.analyze(s.llm, a.get("question", ""), active_window=bool(a.get("active_window", False)))

    def media_control(a: dict, ctx: AgentContext) -> str:
        action = a["action"]
        try:
            return s.spotify.media_key(action)
        except SpotifyError as exc:
            return str(exc)

    def play_music(a: dict, ctx: AgentContext) -> str:
        try:
            return s.spotify.play_query(a["query"])
        except SpotifyError as exc:
            return str(exc)

    def system_status(a: dict, ctx: AgentContext) -> str:
        return monitor.describe()

    def game_mode(a: dict, ctx: AgentContext) -> str:
        if not a.get("enable", True):
            return "Game Mode off. " + str(s.gamemode.disable(restore=bool(a.get("restore", False))))
        found = s.gamemode.scan(include_browsers=bool(a.get("include_browsers", False)), extra=s.game_extra())
        if not found:
            return "Nothing on the safe-to-close list is using noticeable memory right now."
        listing = ", ".join(f"{c.name} ({round(c.memory_mb)} MB)" for c in found[:8])
        s.confirm.request(
            "game_mode_on",
            _note_taint(ctx, f"Turn on Game Mode and close: {listing}?"),
            {"include_browsers": bool(a.get("include_browsers", False))},
        )
        return f"Confirmation pending on screen. Would close: {listing}."

    def tidy_folder(a: dict, ctx: AgentContext) -> str:
        from jarvis.tidy import plan_tidy

        plan = plan_tidy(s.files, a["path"], llm=s.llm, use_ai=True)
        if not plan.moves:
            return plan.summary()
        s.confirm.request(
            "tidy_folder", _note_taint(ctx, plan.summary()),
            {"folder": str(plan.folder), "moves": [[str(x), str(y)] for x, y in plan.moves]},
        )
        return "Confirmation pending on screen. " + plan.summary()

    def web_read(a: dict, ctx: AgentContext) -> str:
        host = host_of(a["url"])
        if ctx.tainted and host not in ctx.hosts:
            s.confirm.request("web_read", _note_taint(ctx, f"Read {a['url']} in a hidden browser?"), {"url": a["url"], "selector": a.get("selector", "")})
            return "Confirmation pending on screen (this site was requested after reading untrusted content)."
        ctx.hosts.add(host)
        page = s.headless.fetch_text(a["url"], a.get("selector", ""), max_chars=4000)
        return f"{page['title']} ({page['url']})\n{page['text']}"

    def save_note(a: dict, ctx: AgentContext) -> str:
        from jarvis.services import SECRET_HINT

        if SECRET_HINT.search(a["text"]):
            return "That looks like a secret, so it was not saved."
        return f"Saved note #{s.memory.add_note(a['text']).id}."

    def add_reminder(a: dict, ctx: AgentContext) -> str:
        return f"Reminder #{s.memory.add_reminder(a['text'], a['when']).id} saved for {a['when']}."

    def current_time(a: dict, ctx: AgentContext) -> str:
        return datetime.now().strftime("%A %d %B %Y, %H:%M")

    S = {"type": "string"}
    return [
        Tool("open_anything", "Open a website, app, file or folder by name or path (e.g. 'my project folder', 'budget.xlsx').",
             {"target": S}, open_anything, ("target",)),
        Tool("open_application", "Launch an installed Windows application by name.", {"name": S}, open_application, ("name",)),
        Tool("open_website", "Open a web address in the default browser.", {"url": S}, open_website, ("url",)),
        Tool("search_files", "Find files or folders on this PC by name.", {"query": S}, search_files, ("query",)),
        Tool("read_file", "Read a text/PDF/Word file so it can be explained. Use path '@last' for the file just opened.",
             {"path": S}, read_file, ("path",), untrusted_output=True),
        Tool("analyze_screen", "Look at the user's screen with the local vision model, e.g. to debug an error or explain code shown.",
             {"question": {"type": "string", "maxLength": 400}, "active_window": {"type": "boolean"}}, analyze_screen,
             untrusted_output=True),
        Tool("media_control", "Control music/volume.",
             {"action": {"type": "string", "enum": ["play", "pause", "next", "previous", "volume_up", "volume_down", "mute"]}},
             media_control, ("action",)),
        Tool("play_music", "Play a song, artist or playlist on Spotify.", {"query": S}, play_music, ("query",)),
        Tool("system_status", "Report CPU, RAM, disk and battery.", {}, system_status),
        Tool("game_mode", "Turn Game Mode on (asks the user first) or off. Frees RAM by closing safe background apps.",
             {"enable": {"type": "boolean"}, "include_browsers": {"type": "boolean"}, "restore": {"type": "boolean"}}, game_mode),
        Tool("tidy_folder", "Group loose files in a folder into PDFs/Images/Code/... sub-folders (asks the user first).",
             {"path": S}, tidy_folder, ("path",)),
        Tool("web_read", "Silently read the text of a public web page (no window opens).",
             {"url": S, "selector": {"type": "string", "maxLength": 200}}, web_read, ("url",), untrusted_output=True),
        Tool("save_note", "Save a note for later.", {"text": {"type": "string", "maxLength": 1000}}, save_note, ("text",)),
        Tool("add_reminder", "Create a reminder.", {"text": S, "when": S}, add_reminder, ("text", "when")),
        Tool("current_time", "Get the current date and time.", {}, current_time),
    ]
