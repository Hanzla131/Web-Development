"""Tests for the Hanzla's AI additions (files, permissions, automation, intents, API, memory)."""
from __future__ import annotations

import json
import time
from pathlib import Path

import pytest

from jarvis.api import Api, ApiError
from jarvis.assistant import Assistant
from jarvis.automation import AutomationEngine, validate_steps
from jarvis.config import Config
from jarvis.files import FileAccessError, FileManager
from jarvis.llm import LlmClient, LlmConfig
from jarvis.memory import MemoryStore
from jarvis.permissions import ConfirmationManager
from jarvis.services import Services, safe_url
from jarvis.tools import ToolContext


@pytest.fixture()
def docs(tmp_path: Path) -> Path:
    folder = tmp_path / "Documents"
    folder.mkdir()
    (folder / "report.txt").write_text("quarterly report text", encoding="utf-8")
    (folder / "photo.jpg").write_bytes(b"jpg")
    (folder / ".env").write_text("KEY=1", encoding="utf-8")
    (folder / "my password list.txt").write_text("x", encoding="utf-8")
    return folder


@pytest.fixture()
def fm(docs: Path, tmp_path: Path) -> FileManager:
    return FileManager(lambda: [str(docs)], tmp_path / "trash")


@pytest.fixture()
def services(tmp_path: Path, docs: Path) -> Services:
    config = Config(tmp_path / "data", tmp_path / "data" / "m.sqlite3", None, "gpt", "http://127.0.0.1:9", "llama3.2")
    memory = MemoryStore(config.database_path)
    memory.set_preference("permitted_dirs", json.dumps([str(docs)]))
    memory.set_preference("full_access", "0")  # full access is ON by default in the app; these tests exercise the restricted mode
    llm = LlmClient(LlmConfig(None, "gpt", "http://127.0.0.1:9", "llama3.2"))  # nothing listens on port 9
    return Services(config, memory, llm)


# --- files -------------------------------------------------------------------

def test_files_block_outside_permitted(fm: FileManager, tmp_path: Path) -> None:
    outside = tmp_path / "other.txt"
    outside.write_text("x")
    with pytest.raises(FileAccessError):
        fm.read_text(str(outside))


def test_files_block_parent_traversal(fm: FileManager) -> None:
    with pytest.raises(FileAccessError):
        fm.check("../other.txt", must_exist=False)


def test_files_hide_and_refuse_secrets(fm: FileManager) -> None:
    names = {h["name"] for h in fm.search("")} | {h["name"] for h in fm.search("e")}
    assert ".env" not in names and "my password list.txt" not in names
    with pytest.raises(FileAccessError):
        fm.read_text(".env")


def test_files_search_and_read(fm: FileManager) -> None:
    hits = fm.search("report")
    assert [h["name"] for h in hits] == ["report.txt"]
    assert "quarterly" in fm.read_text("report.txt")


def test_files_create_never_overwrites_silently(fm: FileManager) -> None:
    with pytest.raises(FileExistsError):
        fm.create_text_file("report.txt", "new")
    fm.create_text_file("report.txt", "new", overwrite=True)
    assert fm.read_text("report.txt") == "new"


def test_delete_moves_to_trash(fm: FileManager, docs: Path) -> None:
    target = fm.move_to_trash("report.txt")
    assert target.exists() and not (docs / "report.txt").exists()


def test_organize_plan_and_apply(fm: FileManager, docs: Path) -> None:
    plan = fm.plan_organize(str(docs))
    moved = fm.apply_organize([(str(a), str(b)) for a, b in plan])
    assert moved == len(plan)
    assert (docs / "Images" / "photo.jpg").exists()


def test_duplicates(fm: FileManager, docs: Path) -> None:
    (docs / "copy.txt").write_text("quarterly report text", encoding="utf-8")
    groups = fm.find_duplicates(str(docs))
    assert len(groups) == 1 and len(groups[0]) == 2


# --- permissions -------------------------------------------------------------

def test_confirmation_runs_only_after_confirm() -> None:
    ran: list[dict] = []
    cm = ConfirmationManager()
    cm.register("delete_file", lambda args: ran.append(args) or "deleted")
    req = cm.request("delete_file", "Delete x?", {"path": "x"})
    assert ran == [] and req["needs_confirmation"]
    ok, msg = cm.confirm(req["confirmation_id"])
    assert ok and msg == "deleted" and ran == [{"path": "x"}]
    assert cm.confirm(req["confirmation_id"])[0] is False  # one-time use


def test_unknown_action_cannot_be_requested() -> None:
    with pytest.raises(ValueError):
        ConfirmationManager().request("run_shell", "rm -rf /")


def test_deny_discards() -> None:
    cm = ConfirmationManager()
    cm.register("send_email", lambda a: "sent")
    req = cm.request("send_email", "send?")
    assert cm.deny(req["confirmation_id"]) and not cm.list_pending()


# --- automation --------------------------------------------------------------

def test_validate_rejects_unknown_and_shell_steps() -> None:
    with pytest.raises(ValueError):
        validate_steps([{"type": "shell", "cmd": "del *"}])
    with pytest.raises(ValueError):
        validate_steps([{"type": "open_app"}])
    assert validate_steps([{"type": "wait", "seconds": "999"}])[0]["seconds"] == "60"


def _wait(engine: AutomationEngine, run_id: int, status: str, timeout: float = 5) -> None:
    end = time.time() + timeout
    while time.time() < end:
        if engine.get(run_id).status == status:  # type: ignore[union-attr]
            return
        time.sleep(0.05)
    raise AssertionError(engine.get(run_id).status)  # type: ignore[union-attr]


def test_workflow_runs_in_order() -> None:
    log: list[str] = []
    engine = AutomationEngine({"note": lambda s: log.append(s["text"]) or "ok"})
    run = engine.start("t", [{"type": "note", "text": "a"}, {"type": "note", "text": "b"}])
    _wait(engine, run.id, "done")
    assert log == ["a", "b"]


def test_workflow_confirm_decline_stops() -> None:
    log: list[str] = []
    engine = AutomationEngine({"note": lambda s: log.append(s["text"]) or "ok"})
    run = engine.start("t", [{"type": "note", "text": "a"}, {"type": "confirm", "message": "go?"}, {"type": "note", "text": "b"}])
    _wait(engine, run.id, "waiting")
    engine.respond(run.id, False)
    _wait(engine, run.id, "cancelled")
    assert log == ["a"]


def test_workflow_cancel_during_wait() -> None:
    engine = AutomationEngine({})
    run = engine.start("t", [{"type": "wait", "seconds": "30"}])
    time.sleep(0.2)
    assert engine.cancel(run.id)
    _wait(engine, run.id, "cancelled")


# --- intents / assistant -----------------------------------------------------

def test_safe_url() -> None:
    assert safe_url("youtube") == "https://www.youtube.com"
    assert safe_url("example.com/a") == "https://example.com/a"
    assert safe_url("javascript:alert(1)") is None
    assert safe_url("file:///C:/Windows") is None
    assert safe_url("two words") is None


def test_intent_find_and_delete_needs_confirmation(services: Services) -> None:
    assistant = Assistant(ToolContext(services.memory, services.llm), services)
    assert "report.txt" in assistant.handle("find report")
    reply = assistant.handle("delete report.txt")
    assert "confirm" in reply.lower()
    assert len(services.confirm.list_pending()) == 1
    assert Path(services.files.permitted_dirs()[0] / "report.txt").exists()  # still there


def test_intent_ram_and_unknown_falls_through(services: Services) -> None:
    assistant = Assistant(ToolContext(services.memory, services.llm), services)
    assert "RAM" in assistant.handle("how much ram am i using")
    assert "Ollama" in assistant.handle("tell me a joke about cats") or "not configured" in assistant.handle("tell me a joke about cats")


def test_ai_offline_is_reported_honestly(services: Services) -> None:
    status = services.llm.status()
    assert status["ollama"] is False and status["model"] is None and status["error"]


def test_remember_refuses_secrets(services: Services) -> None:
    assistant = Assistant(ToolContext(services.memory, services.llm), services)
    assert "did not save" in assistant.handle("remember my password is hunter2")
    assert services.memory.list_notes() == []


# --- memory ------------------------------------------------------------------

def test_memory_conversations_prefs_and_wipe(tmp_path: Path) -> None:
    m = MemoryStore(tmp_path / "x.sqlite3")
    cid = m.create_conversation("Hello")
    m.add_message(cid, "user", "hi")
    m.add_message(cid, "assistant", "hey")
    assert [x["role"] for x in m.get_messages(cid)] == ["user", "assistant"]
    m.set_preference("theme", "light")
    m.set_preference("theme", "dark")
    assert m.get_preference("theme") == "dark"
    n = m.add_note("always reply briefly", "instruction")
    assert m.update_note(n.id, "reply in one line") and m.list_notes("instruction")[0].body == "reply in one line"
    m.log_activity("files", "x")
    m.wipe_all()
    assert m.list_notes() == [] and m.list_conversations() == [] and m.list_activity() == []


def test_original_database_is_migrated(tmp_path: Path) -> None:
    import sqlite3

    path = tmp_path / "old.sqlite3"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL, created_at TEXT NOT NULL)")
    conn.execute("INSERT INTO notes (body, created_at) VALUES ('old note', '2026-01-01T00:00:00')")
    conn.commit()
    conn.close()
    store = MemoryStore(path)
    assert store.list_notes()[0].body == "old note"


# --- API ---------------------------------------------------------------------

class _Listener:
    available = False
    error = "no mic"

    def set_device(self, index):  # noqa: ANN001
        pass


def test_api_rejects_unknown_settings_and_paths(services: Services) -> None:
    api = Api(Assistant(ToolContext(services.memory, services.llm), services), _Listener())
    with pytest.raises(ApiError):
        api.post("/api/settings", {"evil": "1"})
    with pytest.raises(ApiError):
        api.post("/api/nope", {})
    with pytest.raises(ApiError):
        api.post("/api/files/read", {"path": "C:/Windows/System32/config/SAM"})


def test_api_email_requires_valid_recipient_and_confirmation(services: Services) -> None:
    api = Api(Assistant(ToolContext(services.memory, services.llm), services), _Listener())
    did = services.memory.save_draft("", "Hi", "Body")
    with pytest.raises(ApiError):
        api.post("/api/email/send", {"id": did})
    services.memory.update_draft(did, to_addr="a@b.com")
    result = api.post("/api/email/send", {"id": did})
    assert result["needs_confirmation"] and "a@b.com" in result["summary"] and "Body" in result["summary"]
    assert services.memory.get_draft(did)["status"] == "draft"  # nothing sent yet


def test_api_secret_note_refused(services: Services) -> None:
    api = Api(Assistant(ToolContext(services.memory, services.llm), services), _Listener())
    with pytest.raises(ApiError):
        api.post("/api/memory/note", {"body": "my api key is abc"})


def test_chat_stream_reports_ollama_down(services: Services) -> None:
    api = Api(Assistant(ToolContext(services.memory, services.llm), services), _Listener())
    events = list(api.chat_stream({"message": "hello"}))
    assert events[-1]["type"] == "error" and "Ollama" in events[-1]["text"]


# --- open anything / full access ---------------------------------------------

def test_open_file_by_spoken_name_and_followup(services: Services, monkeypatch) -> None:
    opened: list[str] = []
    monkeypatch.setattr(services.files, "open", lambda raw: opened.append(str(raw)))
    assistant = Assistant(ToolContext(services.memory, services.llm), services)
    reply = assistant.handle("open report")
    assert "report.txt" in reply and opened and opened[0].endswith("report.txt")
    assert services.last_opened and services.last_opened["name"] == "report.txt"
    assert services.pending_file is not None  # UI shows "summarise in text / voice" buttons
    # follow-up with no file name uses the file just opened (AI is offline here, so it says so)
    follow = assistant.handle("explain this file")
    assert "report.txt" in follow


def test_open_file_prefers_exact_match(services: Services, docs: Path, monkeypatch) -> None:
    (docs / "report final draft.txt").write_text("x")
    monkeypatch.setattr(services.files, "open", lambda raw: None)
    best, others = services.files.find_best("report")
    assert best["name"] == "report.txt" and others


def test_full_access_allows_outside_but_protects_system_and_secrets(tmp_path: Path, docs: Path) -> None:
    outside = tmp_path / "elsewhere"
    outside.mkdir()
    (outside / "note.txt").write_text("hi")
    (outside / "credentials.json").write_text("{}")
    fm = FileManager(lambda: [str(docs)], tmp_path / "trash", lambda: True)
    assert fm.read_text(str(outside / "note.txt")) == "hi"  # outside permitted folders, allowed in full mode
    with pytest.raises(FileAccessError):
        fm.read_text(str(outside / "credentials.json"))  # secrets still blocked
    system = tmp_path / "Windows" / "System32"
    system.mkdir(parents=True)
    with pytest.raises(FileAccessError):
        fm.check_write(str(system / "x.txt"), must_exist=False)  # system folders never modified
    off = FileManager(lambda: [str(docs)], tmp_path / "trash", lambda: False)
    with pytest.raises(FileAccessError):
        off.read_text(str(outside / "note.txt"))


def test_close_app_needs_confirmation(services: Services, monkeypatch) -> None:
    from jarvis import pc_actions

    monkeypatch.setattr(pc_actions, "find_processes", lambda name: [{"pid": 4242, "name": "notepad.exe"}])
    assistant = Assistant(ToolContext(services.memory, services.llm), services)
    reply = assistant.handle("close notepad")
    assert "Confirm" in reply and len(services.confirm.list_pending()) == 1


def test_settings_page_names() -> None:
    from jarvis.pc_actions import SETTINGS_PAGES

    assert SETTINGS_PAGES["wifi"].startswith("ms-settings:")


# --- v4: telemetry, tools, full access default ---------------------------------

def test_full_access_default_on_and_switchable() -> None:
    from jarvis.files import full_access_from_preference as fa

    assert fa(None) is True and fa("") is True and fa("1") is True
    assert fa("0") is False and fa("off") is False


def test_monitor_snapshot_has_health_and_disks() -> None:
    from jarvis import monitor

    monitor.prime()
    snap = monitor.snapshot(include_processes=True, sort="cpu")
    assert 0 <= snap["health"]["score"] <= 100 and snap["health"]["alerts"]
    assert isinstance(snap["disks"], list) and "down_bps" in snap["network"]
    assert all({"pid", "name", "memory", "cpu"} <= set(row) for row in snap["processes"])


def test_windows_tool_whitelist_rejects_unknown() -> None:
    from jarvis import pc_actions

    with pytest.raises(ValueError):
        pc_actions.open_windows_tool("calc; del /s C:\\")
    assert "taskmgr" in pc_actions.WINDOWS_TOOLS
