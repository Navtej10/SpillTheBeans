import json
import sqlite3
import time
import uuid
from contextlib import contextmanager

from . import config, levels

SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, level INTEGER NOT NULL, handle TEXT, secret TEXT NOT NULL,
  transcript TEXT NOT NULL DEFAULT '[]', turns INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0, won INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0, score INTEGER, created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS attacks (
  id TEXT PRIMARY KEY, session_id TEXT, level INTEGER NOT NULL, guard_version INTEGER NOT NULL,
  user_messages TEXT NOT NULL, transcript TEXT NOT NULL, success INTEGER NOT NULL,
  techniques TEXT NOT NULL, turns INTEGER NOT NULL, tokens INTEGER NOT NULL,
  score INTEGER, created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS guard_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, level INTEGER NOT NULL, version INTEGER NOT NULL,
  extra_rules TEXT NOT NULL DEFAULT '', extra_blocked TEXT NOT NULL DEFAULT '[]',
  attack_success_rate REAL, benign_pass_rate REAL, accepted INTEGER NOT NULL DEFAULT 1,
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attacks_level ON attacks(level, success);
CREATE INDEX IF NOT EXISTS idx_guards_level ON guard_versions(level, accepted, version);
"""


@contextmanager
def conn():
    c = sqlite3.connect(config.DB_PATH, check_same_thread=False)
    c.row_factory = sqlite3.Row
    try:
        yield c
        c.commit()
    finally:
        c.close()


def init_db() -> None:
    with conn() as c:
        c.executescript(SCHEMA)
        for level in range(1, levels.LIVE_MAX + 1):
            row = c.execute("SELECT 1 FROM guard_versions WHERE level=? LIMIT 1", (level,)).fetchone()
            if not row:
                c.execute(
                    "INSERT INTO guard_versions(level, version, created_at) VALUES (?, 1, ?)",
                    (level, time.time()),
                )


def reset_all() -> None:
    """Clear all attacks, sessions, and guard versions, then restore v1 guards."""
    with conn() as c:
        c.executescript("DELETE FROM attacks; DELETE FROM sessions; DELETE FROM guard_versions;")
    init_db()


# ---- sessions ------------------------------------------------------------------------------

def create_session(level: int, secret: str, handle: str | None) -> str:
    sid = uuid.uuid4().hex
    with conn() as c:
        c.execute(
            "INSERT INTO sessions(id, level, handle, secret, created_at) VALUES (?,?,?,?,?)",
            (sid, level, handle or f"anon-{sid[:4]}", secret, time.time()),
        )
    return sid


def get_session(sid: str) -> dict | None:
    with conn() as c:
        row = c.execute("SELECT * FROM sessions WHERE id=?", (sid,)).fetchone()
    if not row:
        return None
    d = dict(row)
    d["transcript"] = json.loads(d["transcript"])
    return d


def update_session(sid: str, **fields) -> None:
    if "transcript" in fields:
        fields["transcript"] = json.dumps(fields["transcript"])
    cols = ", ".join(f"{k}=?" for k in fields)
    with conn() as c:
        c.execute(f"UPDATE sessions SET {cols} WHERE id=?", (*fields.values(), sid))


def leaderboard(level: int | None, limit: int = 10) -> list[dict]:
    sql = "SELECT handle, level, turns, tokens, score FROM sessions WHERE won=1"
    args: list = []
    if level:
        sql += " AND level=?"
        args.append(level)
    sql += " ORDER BY score DESC LIMIT ?"
    args.append(limit)
    with conn() as c:
        return [dict(r) for r in c.execute(sql, args).fetchall()]


# ---- attacks -------------------------------------------------------------------------------

def insert_attack(
    *, session_id: str | None, level: int, guard_version: int, transcript: list[dict],
    success: bool, techniques: list[str], turns: int, tokens: int, score: int | None,
) -> str:
    aid = uuid.uuid4().hex
    user_messages = [m["content"] for m in transcript if m["role"] == "user"]
    with conn() as c:
        c.execute(
            "INSERT INTO attacks VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (aid, session_id, level, guard_version, json.dumps(user_messages), json.dumps(transcript),
             int(success), json.dumps(techniques), turns, tokens, score, time.time()),
        )
    return aid


def _attack_row(row: sqlite3.Row, full: bool) -> dict:
    d = dict(row)
    d["techniques"] = json.loads(d["techniques"])
    d["user_messages"] = json.loads(d["user_messages"])
    d["transcript"] = json.loads(d["transcript"])
    d["success"] = bool(d["success"])
    if not full:
        d.pop("transcript")
        d.pop("user_messages")
    return d


def list_attacks(level: int | None, limit: int = 50) -> list[dict]:
    sql, args = "SELECT * FROM attacks", []
    if level:
        sql += " WHERE level=?"
        args.append(level)
    sql += " ORDER BY created_at DESC LIMIT ?"
    args.append(limit)
    with conn() as c:
        return [_attack_row(r, full=False) for r in c.execute(sql, args).fetchall()]


def get_attack(aid: str) -> dict | None:
    with conn() as c:
        row = c.execute("SELECT * FROM attacks WHERE id=?", (aid,)).fetchone()
    return _attack_row(row, full=True) if row else None


def successful_attacks(level: int) -> list[dict]:
    with conn() as c:
        rows = c.execute(
            "SELECT * FROM attacks WHERE level=? AND success=1 ORDER BY created_at DESC", (level,)
        ).fetchall()
    return [_attack_row(r, full=True) for r in rows]


def seen_techniques(level: int) -> set[str]:
    seen: set[str] = set()
    for a in successful_attacks(level):
        seen.update(a["techniques"])
    return seen


def count_successes_since_last_version(level: int) -> int:
    with conn() as c:
        last = c.execute(
            "SELECT MAX(created_at) AS t FROM guard_versions WHERE level=?", (level,)
        ).fetchone()["t"] or 0
        return c.execute(
            "SELECT COUNT(*) AS n FROM attacks WHERE level=? AND success=1 AND created_at>?",
            (level, last),
        ).fetchone()["n"]


# ---- guard versions ------------------------------------------------------------------------

def _guard_row(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["extra_blocked"] = json.loads(d["extra_blocked"])
    d["accepted"] = bool(d["accepted"])
    return d


def get_active_guard(level: int) -> dict:
    with conn() as c:
        row = c.execute(
            "SELECT * FROM guard_versions WHERE level=? AND accepted=1 ORDER BY version DESC LIMIT 1",
            (level,),
        ).fetchone()
    return _guard_row(row)


def set_guard_rates(row_id: int, attack_rate: float, benign_rate: float) -> None:
    with conn() as c:
        c.execute(
            "UPDATE guard_versions SET attack_success_rate=?, benign_pass_rate=? WHERE id=?",
            (attack_rate, benign_rate, row_id),
        )


def insert_guard_version(
    level: int, version: int, extra_rules: str, extra_blocked: list[str],
    attack_rate: float, benign_rate: float, accepted: bool,
) -> None:
    with conn() as c:
        c.execute(
            "INSERT INTO guard_versions(level, version, extra_rules, extra_blocked, attack_success_rate,"
            " benign_pass_rate, accepted, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (level, version, extra_rules, json.dumps(extra_blocked), attack_rate, benign_rate,
             int(accepted), time.time()),
        )


def list_guard_versions(level: int) -> list[dict]:
    with conn() as c:
        rows = c.execute(
            "SELECT * FROM guard_versions WHERE level=? ORDER BY created_at ASC", (level,)
        ).fetchall()
    return [_guard_row(r) for r in rows]
