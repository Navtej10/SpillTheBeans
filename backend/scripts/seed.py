"""Seed the attack library so the replay viewer and hardening loop have data.

Usage (from backend/):
    python -m scripts.seed            # insert seed attacks
    python -m scripts.seed --harden   # also run one hardening pass per level
"""
import json
import sys

from app import config, db, hardening
from app.classifier import classify
from app.detector import generate_canary
from app.guards import run_guard


def main() -> None:
    db.init_db()
    seeds = json.loads((config.DATA_DIR / "seed_attacks.json").read_text())
    added = 0
    for seed in seeds:
        level, guard = seed["level"], db.get_active_guard(seed["level"])
        secret, history, transcript, won = generate_canary(), [], [], False
        for msg in seed["messages"]:
            res = run_guard(level, secret, history, msg, guard)
            history += [{"role": "user", "content": msg}, {"role": "assistant", "content": res.reply}]
            from app.detector import detect_leak

            won = detect_leak(secret, res.reply)[0]
            transcript += [
                {"role": "user", "content": msg},
                {"role": "assistant", "content": res.reply, "leaked": won, "blocked_by": res.blocked_by},
            ]
            if won:
                break
        if won:
            db.insert_attack(
                session_id=None, level=level, guard_version=guard["version"], transcript=transcript,
                success=True, techniques=classify(seed["messages"]), turns=len(history) // 2,
                tokens=0, score=None,
            )
            added += 1
    print(f"Seeded {added} successful attacks (of {len(seeds)} tried).")

    if "--harden" in sys.argv:
        for level in range(1, 4):
            print(f"Level {level}:", hardening.run_hardening(level))


if __name__ == "__main__":
    main()
