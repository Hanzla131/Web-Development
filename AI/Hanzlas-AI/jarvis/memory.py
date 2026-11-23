from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
import sqlite3


@dataclass(frozen=True)
class Note:
    id: int
    body: str
    created_at: str
    kind: str = "note"  # "note" or "instruction" (important standing instructions)


@dataclass(frozen=True)
class Reminder:
    id: int
    body: str
    remind_at: str
    created_at: str
    done: bool


class MemoryStore:
    def __init__(self, database_path: Path) -> None:
        self.database_path = database_path
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.database_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    body TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS reminders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    body TEXT NOT NULL,
                    remind_at TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    done INTEGER NOT NULL DEFAULT 0
                )
                """
            )
            # Additive migrations: everything below is new in Hanzla's AI and never
            # touches existing rows, so a database from the original Jervis keeps working.
            columns = {row[1] for row in conn.execute("PRAGMA table_info(notes)")}
            if "kind" not in columns:
                conn.execute("ALTER TABLE notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'note'")
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS conversations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    conversation_id INTEGER NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages (conversation_id, id);
                CREATE TABLE IF NOT EXISTS preferences (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS activity (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    category TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS workflows (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE,
                    steps TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS triggers (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE,
                    kind TEXT NOT NULL,
                    spec TEXT NOT NULL,
                    action TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 1,
                    cooldown_seconds INTEGER NOT NULL DEFAULT 600,
                    last_fired TEXT NOT NULL DEFAULT '',
                    fire_count INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS drafts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    to_addr TEXT NOT NULL,
                    subject TEXT NOT NULL,
                    body TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'draft',
                    created_at TEXT NOT NULL
                );
                """
            )

    def add_note(self, body: str, kind: str = "note") -> Note:
        created_at = datetime.now().isoformat(timespec="seconds")
        with self._connect() as conn:
            cursor = conn.execute(
                "INSERT INTO notes (body, created_at, kind) VALUES (?, ?, ?)",
                (body, created_at, kind),
            )
            note_id = int(cursor.lastrowid)
        return Note(note_id, body, created_at, kind)

    def list_notes(self, kind: str | None = None) -> list[Note]:
        query = "SELECT id, body, created_at, kind FROM notes"
        params: tuple[object, ...] = ()
        if kind:
            query += " WHERE kind = ?"
            params = (kind,)
        query += " ORDER BY id DESC"
        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()
        return [
            Note(int(row["id"]), row["body"], row["created_at"], row["kind"] or "note")
            for row in rows
        ]

    def update_note(self, note_id: int, body: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute("UPDATE notes SET body = ? WHERE id = ?", (body, note_id))
            return cursor.rowcount > 0

    def delete_note(self, note_id: int) -> bool:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
            return cursor.rowcount > 0

    def add_reminder(self, body: str, remind_at: str) -> Reminder:
        created_at = datetime.now().isoformat(timespec="seconds")
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO reminders (body, remind_at, created_at, done)
                VALUES (?, ?, ?, 0)
                """,
                (body, remind_at, created_at),
            )
            reminder_id = int(cursor.lastrowid)
        return Reminder(reminder_id, body, remind_at, created_at, False)

    def list_reminders(self, include_done: bool = False) -> list[Reminder]:
        query = """
            SELECT id, body, remind_at, created_at, done
            FROM reminders
        """
        params: tuple[object, ...] = ()
        if not include_done:
            query += " WHERE done = ?"
            params = (0,)
        query += " ORDER BY remind_at ASC, id ASC"

        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()
        return [
            Reminder(
                int(row["id"]),
                row["body"],
                row["remind_at"],
                row["created_at"],
                bool(row["done"]),
            )
            for row in rows
        ]

    def mark_reminder_done(self, reminder_id: int) -> bool:
        with self._connect() as conn:
            cursor = conn.execute(
                "UPDATE reminders SET done = 1 WHERE id = ?",
                (reminder_id,),
            )
            return cursor.rowcount > 0

    # -- conversations ------------------------------------------------------ #

    @staticmethod
    def _now() -> str:
        return datetime.now().isoformat(timespec="seconds")

    def create_conversation(self, title: str = "New chat") -> int:
        now = self._now()
        with self._connect() as conn:
            cursor = conn.execute(
                "INSERT INTO conversations (title, created_at, updated_at) VALUES (?, ?, ?)",
                (title[:80], now, now),
            )
            return int(cursor.lastrowid)

    def list_conversations(self, limit: int = 30) -> list[dict[str, object]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, title, created_at, updated_at FROM conversations "
                "ORDER BY updated_at DESC, id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(row) for row in rows]

    def rename_conversation(self, conversation_id: int, title: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute(
                "UPDATE conversations SET title = ? WHERE id = ?", (title[:80], conversation_id)
            )
            return cursor.rowcount > 0

    def delete_conversation(self, conversation_id: int) -> bool:
        with self._connect() as conn:
            conn.execute("DELETE FROM messages WHERE conversation_id = ?", (conversation_id,))
            cursor = conn.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
            return cursor.rowcount > 0

    def add_message(self, conversation_id: int, role: str, content: str) -> int:
        now = self._now()
        with self._connect() as conn:
            cursor = conn.execute(
                "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)",
                (conversation_id, role, content, now),
            )
            conn.execute(
                "UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id)
            )
            return int(cursor.lastrowid)

    def get_messages(self, conversation_id: int, limit: int | None = None) -> list[dict[str, str]]:
        query = (
            "SELECT role, content, created_at FROM messages "
            "WHERE conversation_id = ? ORDER BY id ASC"
        )
        with self._connect() as conn:
            rows = conn.execute(query, (conversation_id,)).fetchall()
        items = [dict(row) for row in rows]
        return items[-limit:] if limit else items

    # -- preferences -------------------------------------------------------- #

    def set_preference(self, key: str, value: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO preferences (key, value, updated_at) VALUES (?, ?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                (key, value, self._now()),
            )

    def get_preference(self, key: str, default: str | None = None) -> str | None:
        with self._connect() as conn:
            row = conn.execute("SELECT value FROM preferences WHERE key = ?", (key,)).fetchone()
        return row["value"] if row else default

    def all_preferences(self) -> dict[str, str]:
        with self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM preferences").fetchall()
        return {row["key"]: row["value"] for row in rows}

    def delete_preference(self, key: str) -> bool:
        with self._connect() as conn:
            return conn.execute("DELETE FROM preferences WHERE key = ?", (key,)).rowcount > 0

    # -- activity log (tasks + automation history) -------------------------- #

    def log_activity(self, category: str, summary: str, status: str = "ok") -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO activity (category, summary, status, created_at) VALUES (?, ?, ?, ?)",
                (category, summary[:300], status, self._now()),
            )
            # Keep the log bounded so it never grows without limit.
            conn.execute(
                "DELETE FROM activity WHERE id NOT IN (SELECT id FROM activity ORDER BY id DESC LIMIT 2000)"
            )

    def list_activity(self, limit: int = 50, category: str | None = None) -> list[dict[str, object]]:
        query = "SELECT id, category, summary, status, created_at FROM activity"
        params: list[object] = []
        if category:
            query += " WHERE category = ?"
            params.append(category)
        query += " ORDER BY id DESC LIMIT ?"
        params.append(limit)
        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()
        return [dict(row) for row in rows]

    def clear_activity(self) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM activity")

    # -- workflows ---------------------------------------------------------- #

    def save_workflow(self, name: str, steps_json: str) -> int:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO workflows (name, steps, created_at) VALUES (?, ?, ?) "
                "ON CONFLICT(name) DO UPDATE SET steps = excluded.steps",
                (name[:80], steps_json, self._now()),
            )
            row = conn.execute("SELECT id FROM workflows WHERE name = ?", (name[:80],)).fetchone()
            return int(row["id"])

    def list_workflows(self) -> list[dict[str, object]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT id, name, steps, created_at FROM workflows ORDER BY name").fetchall()
        return [dict(row) for row in rows]

    # -- triggers (schedules and event conditions) ---------------------------- #

    def save_trigger(self, name: str, kind: str, spec_json: str, action_json: str, cooldown_seconds: int = 600) -> int:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO triggers (name, kind, spec, action, cooldown_seconds, created_at) VALUES (?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(name) DO UPDATE SET kind = excluded.kind, spec = excluded.spec, "
                "action = excluded.action, cooldown_seconds = excluded.cooldown_seconds",
                (name[:80], kind, spec_json, action_json, int(cooldown_seconds), self._now()),
            )
            row = conn.execute("SELECT id FROM triggers WHERE name = ?", (name[:80],)).fetchone()
            return int(row["id"])

    def list_triggers(self) -> list[dict[str, object]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, name, kind, spec, action, enabled, cooldown_seconds, last_fired, fire_count, created_at "
                "FROM triggers ORDER BY name"
            ).fetchall()
        return [dict(row) for row in rows]

    def set_trigger_enabled(self, trigger_id: int, enabled: bool) -> bool:
        with self._connect() as conn:
            return conn.execute("UPDATE triggers SET enabled = ? WHERE id = ?", (1 if enabled else 0, trigger_id)).rowcount > 0

    def mark_trigger_fired(self, trigger_id: int) -> None:
        with self._connect() as conn:
            conn.execute(
                "UPDATE triggers SET last_fired = ?, fire_count = fire_count + 1 WHERE id = ?", (self._now(), trigger_id)
            )

    def delete_trigger(self, trigger_id: int) -> bool:
        with self._connect() as conn:
            return conn.execute("DELETE FROM triggers WHERE id = ?", (trigger_id,)).rowcount > 0

    def get_workflow(self, workflow_id: int) -> dict[str, object] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, name, steps, created_at FROM workflows WHERE id = ?", (workflow_id,)
            ).fetchone()
        return dict(row) if row else None

    def delete_workflow(self, workflow_id: int) -> bool:
        with self._connect() as conn:
            return conn.execute("DELETE FROM workflows WHERE id = ?", (workflow_id,)).rowcount > 0

    # -- email drafts ------------------------------------------------------- #

    def save_draft(self, to_addr: str, subject: str, body: str) -> int:
        with self._connect() as conn:
            cursor = conn.execute(
                "INSERT INTO drafts (to_addr, subject, body, created_at) VALUES (?, ?, ?, ?)",
                (to_addr, subject, body, self._now()),
            )
            return int(cursor.lastrowid)

    def list_drafts(self) -> list[dict[str, object]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, to_addr, subject, body, status, created_at FROM drafts ORDER BY id DESC"
            ).fetchall()
        return [dict(row) for row in rows]

    def get_draft(self, draft_id: int) -> dict[str, object] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, to_addr, subject, body, status, created_at FROM drafts WHERE id = ?",
                (draft_id,),
            ).fetchone()
        return dict(row) if row else None

    def update_draft(self, draft_id: int, **fields: str) -> bool:
        allowed = {k: v for k, v in fields.items() if k in {"to_addr", "subject", "body", "status"}}
        if not allowed:
            return False
        assignments = ", ".join(f"{key} = ?" for key in allowed)
        with self._connect() as conn:
            cursor = conn.execute(
                f"UPDATE drafts SET {assignments} WHERE id = ?", (*allowed.values(), draft_id)
            )
            return cursor.rowcount > 0

    def delete_draft(self, draft_id: int) -> bool:
        with self._connect() as conn:
            return conn.execute("DELETE FROM drafts WHERE id = ?", (draft_id,)).rowcount > 0

    def wipe_all(self) -> None:
        """Delete every stored memory (used by the Memory page's 'delete everything')."""
        with self._connect() as conn:
            for table in ("notes", "reminders", "messages", "conversations", "activity", "drafts"):
                conn.execute(f"DELETE FROM {table}")
