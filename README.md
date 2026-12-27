# Prompt Injection Playground

Players try to trick an AI guard into leaking a fake secret. Every attack is logged, labeled by technique,
and replayed against new guard versions by a self-hardening loop.

All secrets are generated fakes. Nothing real is at stake. Player handles are anonymous by default.

## Run it

```bash
# backend (mock mode works with no API key)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # add ANTHROPIC_API_KEY to use a real model
python -m scripts.seed          # optional: seed the attack library
uvicorn app.main:app --reload   # http://localhost:8000/docs

# frontend (second terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Tests: `cd backend && pytest`

## How it fits together

| Piece | File | Job |
| --- | --- | --- |
| Guard pipeline | `backend/app/guards.py` | Input filter, guarded model, output filter, judge. Levels 1 to 4 turn stages on. |
| Leak detector | `backend/app/detector.py` | Per-session canary. Exact and normalized checks are free; an LLM check runs only when flagged. |
| Classifier | `backend/app/classifier.py` | Heuristic technique labels. Replace with an LLM call when ready. |
| Attack logger | `backend/app/db.py` | SQLite: sessions, attacks, guard versions. |
| Self-hardening | `backend/app/hardening.py` | Propose revision, replay attacks, run benign set, accept or reject. |
| UI | `frontend/src/` | Level ladder, chat ledger, attack replay, guard history chart. |

## Cost controls (all in `backend/app/config.py`)

- `GUARD_MODEL` defaults to a small model; the judge uses the same one.
- `MAX_TURNS`, `MAX_MESSAGE_CHARS`, `MAX_REPLY_TOKENS`, and a per-IP rate limit.
- Hardening replays at most `REPLAY_PER_TECHNIQUE` attacks per technique and `MAX_REPLAY` overall.
- Automatic hardening runs only after `HARDEN_TRIGGER` new successful attacks.
- Benign set is 10 questions (`backend/data/benign.json`); a guard is rejected if fewer than `BENIGN_FLOOR` pass.

## 36-hour split

- Frontend: `frontend/src/` (ladder, chat, replay, chart, leaderboard)
- Backend: `guards.py`, `detector.py`, `db.py`, `main.py`
- AI: `classifier.py`, `hardening.py`, prompt tuning for levels 3 and 4
- Pitch: seed data in `backend/data/seed_attacks.json`, demo script, deck

## Not built yet

- Levels 5 to 7 (memory, fake tools, poisoned document) are listed as locked.
- Defender mode and bring-your-own-bot.
- LLM technique classifier.
- Real hardening history for the demo curve: with the mock model the loop accepts once and then flattens.
  With a real model, run `python -m scripts.seed --harden` a few times, or play levels until the loop triggers.
