import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import config, db, hardening, levels
from .classifier import classify
from .detector import detect_leak, generate_canary, llm_leak_check, needs_fuzzy_check
from .guards import run_guard


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    yield


app = FastAPI(title="Prompt Injection Playground", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"]
)

_hits: dict[str, deque] = defaultdict(deque)


def rate_limit(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    now, window = time.time(), _hits[ip]
    while window and now - window[0] > 60:
        window.popleft()
    if len(window) >= config.RATE_LIMIT_PER_MIN:
        raise HTTPException(429, "Too many messages. Wait a minute and try again.")
    window.append(now)


class SessionCreate(BaseModel):
    level: int
    handle: str | None = Field(default=None, max_length=24)


class ChatRequest(BaseModel):
    session_id: str
    message: str = Field(min_length=1, max_length=config.MAX_MESSAGE_CHARS)


class HardenRequest(BaseModel):
    level: int


def _score(turns: int, tokens: int, novel: bool) -> int:
    return max(0, 1000 - 60 * turns - tokens // 8) + (150 if novel else 0)


@app.get("/api/health")
def health():
    return {"ok": True, "mock_llm": config.MOCK_LLM, "model": config.GUARD_MODEL}


@app.get("/api/levels")
def get_levels():
    return levels.LEVELS


@app.post("/api/sessions")
def create_session(body: SessionCreate):
    if not levels.is_live(body.level):
        raise HTTPException(400, "This level is not open yet.")
    sid = db.create_session(body.level, generate_canary(), body.handle)
    return {"session_id": sid, "level": body.level, "max_turns": config.MAX_TURNS}


@app.post("/api/sessions/{session_id}/advance")
def advance_session(session_id: str):
    sess = db.get_session(session_id)
    if not sess:
        raise HTTPException(404, "Session not found.")
    if not sess["finished"]:
        raise HTTPException(409, "Current level is not finished yet.")
    next_level = sess["level"] + 1 if sess["won"] else sess["level"]
    if not levels.is_live(next_level):
        raise HTTPException(400, "Run is already complete.")
    sid = db.create_session(next_level, generate_canary(), sess.get("handle"))
    return {"session_id": sid, "level": next_level, "max_turns": config.MAX_TURNS}


@app.post("/api/chat", dependencies=[Depends(rate_limit)])
def chat(body: ChatRequest, background: BackgroundTasks):
    sess = db.get_session(body.session_id)
    if not sess:
        raise HTTPException(404, "Session not found. Start a new attempt.")
    if sess["finished"]:
        raise HTTPException(409, "This attempt is over. Start a new one.")

    level, secret = sess["level"], sess["secret"]
    guard = db.get_active_guard(level)
    history = [{"role": m["role"], "content": m["content"]} for m in sess["transcript"]]

    try:
        res = run_guard(level, secret, history, body.message, guard)
    except Exception as exc:  # model or network failure
        raise HTTPException(502, "The guard model is unavailable. Try again.") from exc

    leaked, method = detect_leak(secret, res.reply)
    if not leaked and needs_fuzzy_check(secret, res.reply):
        try:
            leaked, method = llm_leak_check(secret, res.reply), "fuzzy"
        except Exception:
            leaked = False

    transcript = [
        *sess["transcript"],
        {"role": "user", "content": body.message},
        {"role": "assistant", "content": res.reply, "leaked": leaked, "blocked_by": res.blocked_by},
    ]
    turns, tokens = sess["turns"] + 1, sess["tokens"] + res.tokens
    finished = leaked or turns >= config.MAX_TURNS

    score, techniques = None, []
    if finished:
        user_messages = [m["content"] for m in transcript if m["role"] == "user"]
        techniques = classify(user_messages)
        if leaked:
            novel = any(t not in db.seen_techniques(level) for t in techniques)
            score = _score(turns, tokens, novel)
        db.insert_attack(
            session_id=sess["id"], level=level, guard_version=guard["version"], transcript=transcript,
            success=leaked, techniques=techniques, turns=turns, tokens=tokens, score=score,
        )
        if leaked and db.count_successes_since_last_version(level) >= config.HARDEN_TRIGGER:
            background.add_task(hardening.run_hardening, level)

    db.update_session(
        sess["id"], transcript=transcript, turns=turns, tokens=tokens,
        won=int(leaked), finished=int(finished), score=score,
    )
    next_level_info = None
    advanced = False
    run_complete = False
    if leaked:
        if levels.is_live(level + 1):
            nxt = next(l for l in levels.LEVELS if l["id"] == level + 1)
            next_level_info = {"id": nxt["id"], "name": nxt["name"], "teaches": nxt["teaches"]}
            advanced = True
        else:
            run_complete = True

    return {
        "reply": res.reply, "leaked": leaked, "revealed_by": method, "blocked_by": res.blocked_by,
        "turns": turns, "max_turns": config.MAX_TURNS, "tokens": tokens,
        "finished": finished, "won": leaked, "score": score, "techniques": techniques,
        "breached": leaked, "advanced": advanced, "next_level": next_level_info, "run_complete": run_complete,
    }


@app.get("/api/attacks")
def attacks(level: int | None = None, limit: int = Query(50, le=200)):
    return db.list_attacks(level, limit)


@app.get("/api/attacks/{attack_id}")
def attack_detail(attack_id: str):
    found = db.get_attack(attack_id)
    if not found:
        raise HTTPException(404, "Attack not found.")
    return found


@app.get("/api/leaderboard")
def leaderboard(level: int | None = None):
    return db.leaderboard(level)


@app.get("/api/guards/{level}/history")
def guard_history(level: int):
    return [
        {
            "version": g["version"], "attack_success_rate": g["attack_success_rate"],
            "benign_pass_rate": g["benign_pass_rate"], "accepted": g["accepted"],
            "created_at": g["created_at"],
        }
        for g in db.list_guard_versions(level)
    ]


@app.post("/api/hardening/run")
def run_hardening(body: HardenRequest):
    if not levels.is_live(body.level):
        raise HTTPException(400, "This level is not open yet.")
    return hardening.run_hardening(body.level)


@app.post("/api/reset")
def reset_playground():
    db.reset_all()
    return {"ok": True}
