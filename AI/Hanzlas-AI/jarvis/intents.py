"""Natural-language shortcuts ('open Spotify', 'find my python project', 'how much RAM...').

Every intent maps onto the same safe functions the UI uses. Anything consequential is
turned into a confirmation request instead of being executed.
"""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

from jarvis import email_assistant, monitor
from jarvis.files import FileAccessError
from jarvis.services import SITE_ALIASES, Services, open_url, safe_url
from jarvis.spotify import SpotifyError
from jarvis.system_tasks import open_app

if TYPE_CHECKING:  # pragma: no cover
    pass

MEDIA_WORDS = {
    "pause": "pause", "pause music": "pause", "stop music": "pause", "pause spotify": "pause",
    "resume": "play", "resume music": "play", "continue music": "play",
    "next": "next", "next song": "next", "next track": "next", "skip": "next", "skip song": "next",
    "previous": "previous", "previous song": "previous", "previous track": "previous", "go back": "previous",
    "volume up": "volume_up", "turn it up": "volume_up", "louder": "volume_up",
    "volume down": "volume_down", "turn it down": "volume_down", "quieter": "volume_down",
    "mute": "mute",
}

_ARTICLES = re.compile(r"^(?:my|the|a|an)\s+", re.IGNORECASE)


def _clean(text: str) -> str:
    return _ARTICLES.sub("", text.strip().strip(".?!\"' ")).strip()


def _fmt_size(size: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if size < 1024 or unit == "GB":
            return f"{size:.0f} {unit}" if unit == "B" else f"{size:.1f} {unit}"
        size /= 1024
    return f"{size} B"


def _format_hits(hits: list[dict]) -> str:
    lines = []
    for hit in hits[:12]:
        kind = "📁" if hit["folder"] else "📄"
        extra = "" if hit["folder"] else f" ({_fmt_size(hit['size'])})"
        lines.append(f"{kind} {hit['path']}{extra}")
    more = f"\n…and {len(hits) - 12} more." if len(hits) > 12 else ""
    return "\n".join(lines) + more


def route(services: Services, command: str) -> str | None:
    """Return a reply if ``command`` matched an intent, else None (falls through to the AI)."""
    text = command.strip()
    low = text.lower().rstrip("?!. ")
    s = services

    # --- system information --------------------------------------------------
    if re.search(r"\b(how much|what'?s my|what is my|check)\b.*\b(ram|memory)\b", low) or low in {"ram", "ram usage"}:
        mem = monitor.memory_info()
        if not mem.get("available"):
            return "I could not read memory information on this system."
        return f"You are using {mem['used'] / 1024**3:.1f} GB of {mem['total'] / 1024**3:.1f} GB RAM ({mem['percent']}%)."
    if re.search(r"\b(cpu|processor)\b.*\b(usage|using|load|percent)\b|\bhow busy\b", low) or low == "cpu usage":
        cpu = monitor.cpu_info()
        return f"CPU is at {cpu['percent']}% across {cpu['cores']} logical cores."
    if re.search(r"\b(disk|storage|space)\b.*\b(left|free|usage|used|available)\b|\bhow much (disk|storage)\b", low):
        d = monitor.disk_info()
        return f"{d['free'] / 1024**3:.1f} GB free of {d['total'] / 1024**3:.1f} GB on {d['path']} ({d['percent']}% used)."
    if low in {"system status", "system info", "pc status", "how is my pc", "how's my pc"}:
        return monitor.describe()

    # --- media controls ---------------------------------------------------------
    if low in MEDIA_WORDS:
        try:
            if s.spotify.status()["api_connected"] and MEDIA_WORDS[low] in {"pause", "play", "next", "previous"}:
                s.spotify.command(MEDIA_WORDS[low])
                return "Done."
            return s.spotify.media_key(MEDIA_WORDS[low])
        except SpotifyError as exc:
            return str(exc)

    # --- spotify ---------------------------------------------------------------
    if re.fullmatch(r"(open|launch|start) spotify", low):
        return s.spotify.launch()
    match = re.match(r"(?:play|put on|start playing)\s+(.+)", low)
    if match:
        query = _clean(match.group(1))
        query = re.sub(r"\s+on spotify$", "", query)
        s.memory.log_activity("spotify", f"play {query}")
        return s.spotify.play_query(query)
    if low in {"play", "play music"}:
        return s.spotify.launch()
    if re.search(r"what('?s| is) (playing|this song)|now playing|current song", low):
        try:
            info = s.spotify.now_playing()
        except SpotifyError as exc:
            return f"I cannot read the current track: {exc}"
        if not info:
            return "Nothing is playing right now."
        return f"{info['track']} by {info['artists']} ({info['album']})."

    # --- files -------------------------------------------------------------------
    match = re.match(r"(?:find|search for|locate|where is|look for)\s+(.+)", low)
    if match:
        query = _clean(match.group(1))
        folders_only = bool(re.search(r"\bfolders?\b", query))
        query = re.sub(r"\b(files?|folders?|projects?|called|named|on my pc|in my pc)\b", " ", query).strip()
        query = re.sub(r"\s+", " ", query)
        if not query:
            return "Tell me part of the name to look for, for example: find python project."
        wants_project = "project" in match.group(1)
        hits = s.files.search(query, folders_only=folders_only or wants_project)
        if not hits and wants_project:
            hits = s.files.search(query)
        if not hits:
            dirs = ", ".join(str(p) for p in s.files.permitted_dirs()) or "none set"
            return f"I did not find anything matching “{query}” in your permitted folders ({dirs})."
        s.memory.log_activity("files", f"search {query}")
        return f"Found {len(hits)} match(es) for “{query}”:\n" + _format_hits(hits)

    match = re.match(r"(?:explain|summari[sz]e|read|what'?s in)\s+(?:this |the |my )?(?:file |document |doc )?(.+)", low)
    name = _clean(re.sub(r"\b(file|document|doc|aloud|out loud)\b", "", match.group(1))) if match else ""
    if match and name and name not in {"this", "it", "that"} and re.search(r"\.\w{2,5}\b|\b(file|document|doc)\b", low):
        try:
            hits = [h for h in s.files.search(name, limit=5) if not h["folder"]]
            if not hits:
                return f"I could not find a file matching “{name}” in your permitted folders."
            return f"{hits[0]['path']}\n\n" + s.summarize_file(hits[0]["path"])
        except FileAccessError as exc:
            return str(exc)

    match = re.match(r"(?:open|show)\s+(?:the |my )?(downloads|documents|desktop|pictures|music|videos)(?: folder)?$", low)
    if match:
        from jarvis.system_tasks import open_folder

        return open_folder(match.group(1))

    match = re.match(r"(?:create|make|new)\s+(?:a\s+)?folder\s+(?:called\s+|named\s+)?(.+)", text, flags=re.IGNORECASE)
    if match:
        try:
            path = s.files.create_folder(match.group(1).strip().strip("\"'"))
            s.memory.log_activity("files", f"created folder {path}")
            return f"Created folder {path}."
        except FileAccessError as exc:
            return str(exc)

    match = re.match(r"(?:create|make|new)\s+(?:a\s+)?(?:text\s+)?file\s+(?:called\s+|named\s+)?(\S+)(?:\s+(?:with|containing)\s+(.+))?", text, flags=re.IGNORECASE)
    if match:
        name, content = match.group(1).strip("\"'"), match.group(2) or ""
        try:
            path = s.files.create_text_file(name, content)
            s.memory.log_activity("files", f"created file {path}")
            return f"Created {path}."
        except FileExistsError as exc:
            pending = s.confirm.request("overwrite_file", f"Overwrite {exc}?", {"path": name, "content": content})
            return f"{exc} already exists. Confirm the overwrite in the banner to continue. ({pending['summary']})"
        except FileAccessError as exc:
            return str(exc)

    match = re.match(r"(?:delete|remove)\s+(?:the\s+|my\s+)?(?:file\s+)?(.+)", text, flags=re.IGNORECASE)
    if match and not re.match(r"(?:delete|remove)\s+(?:note|reminder)", low):
        name = match.group(1).strip().strip("\"'")
        try:
            hits = s.files.search(name, limit=3)
            if not hits:
                return f"I could not find “{name}” in your permitted folders."
            target = hits[0]["path"]
            s.confirm.request("delete_file", f"Move to trash: {target}", {"path": target})
            return f"Found {target}. I will not delete anything until you confirm in the banner."
        except FileAccessError as exc:
            return str(exc)

    # --- email -------------------------------------------------------------------
    match = re.match(r"(?:write|compose|draft|prepare)\s+(?:an?\s+)?(?:e-?mail|mail|message)\s+to\s+(.+)", text, flags=re.IGNORECASE)
    if match:
        return draft_email(s, match.group(1))

    # --- Windows settings pages, screenshots, closing apps ------------------------
    from jarvis import pc_actions

    match = re.match(r"(?:open|show|go to)\s+(?:the\s+|my\s+)?(.+?)\s+settings$", low)
    if match:
        reply = pc_actions.open_settings_page(match.group(1))
        if reply:
            s.memory.log_activity("open", f"settings {match.group(1)}")
            return reply
    if low in {"screenshot", "take a screenshot", "take screenshot", "capture screen", "capture my screen"}:
        try:
            path = pc_actions.screenshot()
            s.last_opened = {"path": path, "name": path.rsplit("\\", 1)[-1], "folder": ""}
            s.pending_file = s.last_opened
            s.memory.log_activity("pc", "screenshot")
            return f"Screenshot saved: {path}"
        except Exception as exc:
            return f"I could not take a screenshot: {exc}"
    match = re.match(r"(?:close|quit|exit|kill|stop)\s+(?:the\s+|my\s+)?(.+?)(?:\s+app)?$", low)
    if match and low not in {"stop", "stop music"}:
        procs = pc_actions.find_processes(match.group(1))
        if not procs:
            return f"I could not find a running program called “{match.group(1)}”."
        names = sorted({p["name"] for p in procs})
        s.confirm.request(
            "close_app",
            f"Close {len(procs)} running process(es): {', '.join(names)}?\nUnsaved work in them may be lost.",
            {"pids": [p["pid"] for p in procs], "name": match.group(1)},
        )
        return f"I found {', '.join(names)} running. Confirm in the pop-up to close it."
    if low in {"lock", "lock pc", "lock my pc", "lock the pc", "lock screen"}:
        s.confirm.request("system_power", "Lock this PC now?", {"action": "lock"})
        return "Please confirm in the pop-up to lock the PC."
    if low in {"shut down", "shutdown", "shut down the pc", "turn off the pc", "turn off my pc"}:
        s.confirm.request("system_power", "Shut down this PC in 30 seconds?", {"action": "shutdown"})
        return "Please confirm in the pop-up before I shut down."
    if low in {"restart", "restart pc", "restart my pc", "reboot"}:
        s.confirm.request("system_power", "Restart this PC in 30 seconds?", {"action": "restart"})
        return "Please confirm in the pop-up before I restart."

    # --- follow-ups about the file that was just opened -------------------------------
    match = re.match(r"(?:explain|summari[sz]e|read|describe|what'?s in|tell me about)\s+(?:this|it|that)(?:\s+(?:file|document|doc))?(?:\s+(?:aloud|out loud))?$", low)
    if match or low in {"read it aloud", "read this aloud", "read aloud"}:
        last = s.last_opened
        if not last or last.get("folder"):
            return "Open a file first (for example “open resume”), then ask me to explain it."
        try:
            return f"{last['name']}\n\n" + s.summarize_file(last["path"])
        except FileAccessError as exc:
            return str(exc)

    # --- open anything: websites, apps, files and folders anywhere ----------------------
    match = re.match(r"(?:open|launch|start|show|go to)\s+(?:up\s+)?(?:the\s+|my\s+)?(?:(file|document|doc|folder|directory)\s+)?(.+)", text, flags=re.IGNORECASE)
    if match:
        kind, target = (match.group(1) or "").lower(), _clean(match.group(2))
        if not target:
            return "Tell me what to open, for example “open my resume” or “open Spotify”."
        s.memory.log_activity("open", target)
        if kind in {"folder", "directory"} and target.lower() in {"downloads", "documents", "desktop", "pictures", "music", "videos", "home"}:
            from jarvis.system_tasks import open_folder

            return open_folder(target)
        if re.match(r"^[a-zA-Z]:[\\/]|^~", target):
            reply, info = s.open_anything(target)
            if info and not info.get("folder"):
                s.pending_file = info
            return reply
        if kind in {"folder", "directory"}:
            try:
                best, others = s.files.find_best(target, prefer_folder=True)
            except FileAccessError as exc:
                return str(exc)
            if best is None:
                return f"I could not find a folder called “{target}”."
            s.files.open(best["path"])
            s.last_opened = {"path": best["path"], "name": best["name"], "folder": "1"}
            return f"Opened folder: {best['path']}"
        if kind in {"file", "document", "doc"}:
            try:
                best, others = s.files.find_best(target, prefer_folder=False)
            except FileAccessError as exc:
                return str(exc)
            if best is None:
                return f"I could not find a file called “{target}”."
            s.files.open(best["path"])
            s.last_opened = {"path": best["path"], "name": best["name"], "folder": ""}
            s.pending_file = s.last_opened
            extra = ("\n\nOther matches:\n" + "\n".join(f"• {o['path']}" for o in others)) if others else ""
            return f"Opened file: {best['path']}{extra}"
        reply, info = s.open_anything(target)
        if info and not info.get("folder"):
            s.pending_file = info
        return reply

    return None


def draft_email(s: Services, request: str) -> str:
    """'write an email to my teacher asking for an extension' -> saved draft written by the local AI."""
    address = re.search(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", request)
    to_addr = address.group(0) if address else ""
    purpose = request if not address else request.replace(to_addr, "").strip()
    prompt = (
        "Write a clear, polite, professional email.\n"
        f"Request: to {purpose}\n"
        "Reply with exactly: a first line 'Subject: <subject>' then a blank line then the email body. "
        "Do not invent facts, names or dates; use [brackets] for anything the user must fill in."
    )
    reply = s.llm.chat_with_history([{"role": "user", "content": prompt}])
    if reply.lower().startswith(("ollama is not running", "no ollama models", "lost connection", "ollama returned")):
        return reply + " I could not write the email without the local AI."
    subject, body = email_assistant.parse_ai_draft(reply)
    draft_id = s.memory.save_draft(to_addr, subject or "(no subject)", body)
    s.memory.log_activity("email", f"drafted: {subject or purpose[:40]}")
    note = "" if to_addr else " There is no recipient address yet - add it on the Email page."
    return (
        f"I saved draft #{draft_id}. It has NOT been sent.{note}\n\n"
        f"Subject: {subject}\n\n{body}\n\nOpen the Email page to edit and send it (you will be asked to confirm)."
    )
