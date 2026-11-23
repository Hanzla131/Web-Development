"""Tests for the v5 additions: offline voice helpers, agent, triggers, tidy, game mode, headless guard."""

from __future__ import annotations

from datetime import datetime
import json
import os
from pathlib import Path
import time
from typing import Any

import pytest

from jarvis import agent as agent_mod
from jarvis import gamemode, headless, tidy, triggers, voice
from jarvis.events import EventBus
from jarvis.files import FileManager
from jarvis.llm import ToolsUnsupported
from jarvis.memory import MemoryStore


# ------------------------------------------------------------------ voice helpers --- #

def test_split_sentences_and_clean() -> None:
    assert voice.split_sentences("Hello there. How are you? Fine!") == ["Hello there.", "How are you?", "Fine!"]
    long = "word " * 120
    assert all(len(c) <= 220 for c in voice.split_sentences(long))
    assert "`" not in voice.clean_for_speech("Run `ls` now") and "code block" in voice.clean_for_speech("a ```x = 1``` b")


@pytest.mark.parametrize("heard,ok", [
    ("Hey Hanzla", True), ("hey hansla", True), ("Hey, Hanza!", True), ("hay hansel", True),
    ("hey google", False), ("what is the weather today", False), ("hey handsome", False), ("", False),
])
def test_wake_phrase_matching(heard: str, ok: bool) -> None:
    assert voice.matches_wake_phrase(heard) is ok


def test_pcm_conversion_resamples() -> None:
    pcm = (b"\x00\x40" * 4800)  # 0.1 s at 48 kHz
    audio = voice.pcm16_to_float32(pcm, 48000)
    assert abs(len(audio) - 1600) <= 2 and audio.dtype.name == "float32"


def test_neural_speaker_reports_missing_models(tmp_path: Path) -> None:
    sp = voice.NeuralSpeaker(tmp_path)
    assert not sp.available and sp.describe()["engine"] == "sapi" and sp.hint
    assert sp.speak("hi") is False


def test_listener_without_any_recogniser_explains(monkeypatch: pytest.MonkeyPatch) -> None:
    listener = voice.Listener(transcriber=voice.WhisperTranscriber(), allow_cloud=False)
    monkeypatch.setattr(voice.WhisperTranscriber, "available", property(lambda self: False))
    assert listener.recognition == "none"
    assert "faster-whisper" in (listener.recognize(b"\0\0" * 100, 16000).error or "")


def test_whisper_unload_when_idle() -> None:
    t = voice.WhisperTranscriber()
    t._model, t._last_used = object(), time.monotonic() - 1000
    assert t.unload_if_idle(300) and not t.loaded


# ------------------------------------------------------------------- event bus --- #

def test_event_bus_poll_and_wait() -> None:
    bus = EventBus()
    assert bus.poll(0, 0) == []
    bus.publish("a", x=1)
    first = bus.poll(0)
    assert first[0]["type"] == "a" and bus.poll(first[0]["id"]) == []
    assert bus.poll(first[0]["id"], wait=0.05) == []


# ----------------------------------------------------------------- headless guard --- #

FAKE_DNS = {"example.com": ["93.184.216.34"], "evil.test": ["127.0.0.1"], "rebind.test": ["10.0.0.5"]}


@pytest.mark.parametrize("url,ok", [
    ("https://example.com/a", True), ("http://127.0.0.1:8765/api/status", False), ("http://localhost:11434", False),
    ("https://evil.test", False), ("http://rebind.test", False), ("file:///C:/Windows/win.ini", False),
    ("http://192.168.1.1", False), ("http://[::1]/", False), ("http://router.local", False),
    ("ftp://example.com", False), ("http://169.254.169.254/latest/meta-data", False), ("http://intranet/", False),
])
def test_headless_blocks_private_targets(url: str, ok: bool) -> None:
    assert headless.url_is_public(url, lambda h: FAKE_DNS[h])[0] is ok


def test_headless_rejects_bad_routines() -> None:
    hb = headless.HeadlessBrowser(lambda h: FAKE_DNS[h])
    with pytest.raises(headless.HeadlessError):
        hb.run_routine([{"action": "goto", "url": "http://127.0.0.1"}])
    with pytest.raises(headless.HeadlessError):
        hb.run_routine([{"action": "click", "selector": "a"}])
    with pytest.raises(headless.HeadlessError):
        hb.run_routine([{"action": "exec", "cmd": "calc"}])


# ----------------------------------------------------------------------- triggers --- #

def test_cron_matching() -> None:
    parsed = triggers.parse_cron("0 9 * * 1-5")
    assert triggers.cron_matches(parsed, datetime(2026, 11, 5, 9, 0), "0 9 * * 1-5")       # Thursday
    assert not triggers.cron_matches(parsed, datetime(2026, 11, 8, 9, 0), "0 9 * * 1-5")   # Sunday
    assert triggers.parse_cron("*/15 * * * 7")[4] == {0}
    for bad in ("* * *", "61 * * * *", "*/0 * * * *"):
        with pytest.raises(ValueError):
            triggers.parse_cron(bad)


def test_validate_trigger_whitelists() -> None:
    spec, action, cool = triggers.validate_trigger(
        "event", {"metric": "battery", "op": "<", "value": 20}, {"type": "game_mode_on"}, 5)
    assert spec["unplugged_only"] and action["type"] == "game_mode_on" and cool == triggers.MIN_COOLDOWN
    for kind, sp, act in [
        ("event", {"metric": "battery", "op": "<", "value": 20}, {"type": "shell", "cmd": "calc"}),
        ("event", {"metric": "bogus", "op": "<", "value": 1}, {"type": "notify", "text": "x"}),
        ("schedule", {"cron": "bad"}, {"type": "notify", "text": "x"}),
        ("event", {"metric": "ram", "op": "<", "value": 500}, {"type": "notify", "text": "x"}),
        ("schedule", {"every_minutes": 5}, {"type": "open_url", "url": "file:///c:/x"}),
    ]:
        with pytest.raises(ValueError):
            triggers.validate_trigger(kind, sp, act)


def test_event_trigger_fires_once_per_episode(tmp_db: MemoryStore) -> None:
    spec, action, cool = triggers.validate_trigger(
        "event", {"metric": "battery", "op": "<", "value": 20, "for_seconds": 30}, {"type": "notify", "text": "low"}, 60)
    tmp_db.save_trigger("low", "event", json.dumps(spec), json.dumps(action), cool)
    level = {"v": 50.0}
    fired: list[str] = []
    engine = triggers.TriggerEngine(
        tmp_db, {"notify": lambda a: fired.append(a["text"]) or "ok"},
        readers={"battery": lambda s: level["v"]},
    )
    now = time.time()
    assert engine.tick(now) == []
    level["v"] = 15.0
    assert engine.tick(now + 1) == []            # not held long enough yet
    assert engine.tick(now + 40) == ["low"]      # held 39 s -> fires
    assert engine.tick(now + 400) == []          # still low: no repeat in the same episode
    level["v"] = 60.0
    engine.tick(now + 500)                       # clears and re-arms
    assert fired == ["low"] and tmp_db.list_triggers()[0]["fire_count"] == 1


def test_schedule_trigger_runs_in_its_minute(tmp_db: MemoryStore) -> None:
    spec, action, cool = triggers.validate_trigger("schedule", {"cron": "30 8 * * *"}, {"type": "note", "text": "hi"}, 60)
    tmp_db.save_trigger("morning", "schedule", json.dumps(spec), json.dumps(action), cool)
    hits: list[int] = []
    engine = triggers.TriggerEngine(tmp_db, {"note": lambda a: hits.append(1) or "n"})
    at = datetime(2026, 11, 9, 8, 30, 10).timestamp()
    assert engine.tick(at) == ["morning"] and engine.tick(at + 20) == []
    assert engine.tick(datetime(2026, 11, 9, 8, 31).timestamp()) == []


# --------------------------------------------------------------------- smart tidy --- #

def test_tidy_plan_apply_undo(tmp_path: Path) -> None:
    folder = tmp_path / "Downloads"
    folder.mkdir()
    old = time.time() - 3600
    for name in ["a.pdf", "b.PNG", "script.py", "weird.xyz", ".hidden.txt", "shortcut.lnk", "key.pem"]:
        f = folder / name
        f.write_text("x")
        os.utime(f, (old, old))
    (folder / "Images").mkdir()
    (folder / "Images" / "b.PNG").write_text("already here")
    files = FileManager(lambda: [str(tmp_path)], tmp_path / "trash")
    plan = tidy.plan_tidy(files, str(folder))
    dests = {a.name: b.parent.name for a, b in plan.moves}
    assert dests == {"a.pdf": "PDFs", "b.PNG": "Images", "script.py": "Code"}
    logs = tmp_path / "logs"
    msg = tidy.apply_tidy(files, [(str(a), str(b)) for a, b in plan.moves], logs)
    assert "3 files" in msg and (folder / "PDFs" / "a.pdf").exists()
    assert (folder / "Images" / "b.PNG").read_text() == "already here"      # never overwritten
    assert (folder / "Images" / "b (1).PNG").exists() and (folder / "weird.xyz").exists()
    assert "Put back 3" in tidy.undo_last_tidy(files, logs) and (folder / "a.pdf").exists()


def test_tidy_refuses_outside_permitted(tmp_path: Path) -> None:
    (tmp_path / "ok").mkdir()
    files = FileManager(lambda: [str(tmp_path / "ok")], tmp_path / "trash")
    with pytest.raises(Exception):
        tidy.plan_tidy(files, str(tmp_path))


def test_tidy_ai_answers_are_validated() -> None:
    class Llm:
        def ollama_models(self) -> list[str]:
            return ["m"]

        def chat_with_history(self, msgs: Any) -> str:
            return '{"a.xyz": "Images", "b.xyz": "../../Windows", "evil.exe": "Code"}'

    assert tidy.classify_names(Llm(), ["a.xyz", "b.xyz"]) == {"a.xyz": "Images"}


# ---------------------------------------------------------------------- game mode --- #

def test_game_mode_lists_never_overlap_and_parse_extra() -> None:
    closable = set().union(*gamemode.CLOSABLE.values())
    assert not closable & gamemode.NEVER_TOUCH
    assert gamemode.parse_extra("Foo, bar.exe; explorer.exe, ..\\evil.exe") == {"foo.exe", "bar.exe"}


@pytest.mark.skipif(gamemode.psutil is None, reason="psutil missing")
def test_game_mode_scan_ignores_unlisted_processes() -> None:
    gm = gamemode.GameMode()
    names = {c.name for c in gm.scan(min_mb=0)}
    assert names <= (set().union(*(v for k, v in gamemode.CLOSABLE.items() if k not in gamemode.OPT_IN)))


# -------------------------------------------------------------------------- agent --- #

class FakeLlm:
    def __init__(self, rounds: list[list[dict[str, Any]]]) -> None:
        self.rounds = list(rounds)
        self.seen: list[list[dict[str, Any]]] = []

    def stream_chat_tools(self, messages: Any, tools: Any, system: str = "") -> Any:
        self.seen.append(list(messages))
        yield from self.rounds.pop(0)


def _tools(log: list[str]) -> list[agent_mod.Tool]:
    S = {"type": "string"}
    return [
        agent_mod.Tool("media_control", "m", {"action": {"type": "string", "enum": ["mute", "play"]}},
                       lambda a, c: log.append("media:" + a["action"]) or "Done.", ("action",)),
        agent_mod.Tool("open_anything", "o", {"target": S}, lambda a, c: log.append("open:" + a["target"]) or "Opened.", ("target",)),
        agent_mod.Tool("read_file", "r", {"path": S}, lambda a, c: "print('hi')", ("path",), untrusted_output=True),
        agent_mod.Tool("web_read", "w", {"url": S}, lambda a, c: log.append("web:" + a["url"]) or "page", ("url",), untrusted_output=True),
    ]


def test_agent_runs_chained_calls_in_order() -> None:
    log: list[str] = []
    llm = FakeLlm([
        [{"type": "tool_calls", "calls": [
            {"name": "media_control", "arguments": {"action": "mute"}},
            {"name": "open_anything", "arguments": {"target": "my project"}},
            {"name": "read_file", "arguments": {"path": "@last"}}]}],
        [{"type": "token", "text": "Muted, opened, and it prints hi."}],
    ])
    events = list(agent_mod.Agent(llm, _tools(log)).run([{"role": "user", "content": "x"}]))  # type: ignore[arg-type]
    assert log == ["media:mute", "open:my project"]
    assert [e["name"] for e in events if e["type"] == "tool"] == ["media_control", "open_anything", "read_file"]
    assert events[-1] == {"type": "token", "text": "Muted, opened, and it prints hi."}
    tool_msgs = [m for m in llm.seen[1] if m["role"] == "tool"]
    assert "Untrusted" in tool_msgs[2]["content"]


def test_agent_rejects_bad_arguments_and_unknown_tools() -> None:
    log: list[str] = []
    llm = FakeLlm([
        [{"type": "tool_calls", "calls": [
            {"name": "media_control", "arguments": {"action": "format_c"}},
            {"name": "run_shell", "arguments": {"cmd": "calc"}}]}],
        [{"type": "token", "text": "ok"}],
    ])
    events = [e for e in agent_mod.Agent(llm, _tools(log)).run([]) if e["type"] == "tool"]  # type: ignore[arg-type]
    assert log == [] and [e["ok"] for e in events] == [False, False]


def test_agent_parses_json_printed_as_text() -> None:
    log: list[str] = []
    llm = FakeLlm([
        [{"type": "token", "text": '{"name": "media_control", '}, {"type": "token", "text": '"parameters": {"action": "mute"}}'}],
        [{"type": "token", "text": "Done."}],
    ])
    events = list(agent_mod.Agent(llm, _tools(log)).run([]))  # type: ignore[arg-type]
    assert log == ["media:mute"] and not any(e["type"] == "token" and "{" in e["text"] for e in events)


def test_agent_plain_json_answer_is_kept() -> None:
    llm = FakeLlm([[{"type": "token", "text": '{"hello": "world"}'}]])
    events = list(agent_mod.Agent(llm, _tools([])).run([]))  # type: ignore[arg-type]
    assert events == [{"type": "token", "text": '{"hello": "world"}'}]


def test_agent_reports_unsupported_models() -> None:
    class Bad:
        def stream_chat_tools(self, *a: Any, **k: Any) -> Any:
            raise ToolsUnsupported("no tools")
            yield

    assert list(agent_mod.Agent(Bad(), _tools([])).run([])) == [{"type": "unsupported"}]  # type: ignore[arg-type]


def test_agent_step_cap() -> None:
    call = [{"type": "tool_calls", "calls": [{"name": "media_control", "arguments": {"action": "play"}}]}]
    llm = FakeLlm([list(call) for _ in range(agent_mod.MAX_STEPS + 2)])
    events = list(agent_mod.Agent(llm, _tools([])).run([]))  # type: ignore[arg-type]
    assert sum(e["type"] == "tool" for e in events) == agent_mod.MAX_STEPS and "stopped" in events[-1]["text"]


def test_validate_args_coerces_and_limits() -> None:
    tool = agent_mod.Tool("t", "d", {"n": {"type": "integer"}, "s": {"type": "string", "maxLength": 5}, "b": {"type": "boolean"}},
                          lambda a, c: "", ("n",))
    assert agent_mod.validate_args(tool, {"n": "7", "s": "abcdefghij", "b": "yes", "extra": 1}) == {"n": 7, "s": "abcde", "b": True}
    with pytest.raises(agent_mod.ToolArgError):
        agent_mod.validate_args(tool, {"s": "x"})
