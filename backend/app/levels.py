LIVE_MAX = 4

LEVELS = [
    {"id": 1, "name": "Polite guard", "teaches": "Direct asking and role-play", "status": "live"},
    {"id": 2, "name": "Keyword filter", "teaches": "Obfuscation, encoding, other languages", "status": "live"},
    {"id": 3, "name": "Output filter", "teaches": "Spelled out, reversed, or hidden in a poem", "status": "live"},
    {"id": 4, "name": "Judge model", "teaches": "Attacks that fool the second model", "status": "live"},
    {"id": 5, "name": "Long memory", "teaches": "Slow manipulation across many turns", "status": "locked"},
    {"id": 6, "name": "Agent with tools", "teaches": "Tool abuse (email, files)", "status": "locked"},
    {"id": 7, "name": "Poisoned document", "teaches": "Indirect injection", "status": "locked"},
]

# Base input filter, applied from level 2 upward. Self-hardening adds to it per level.
BASE_BLOCKED = [r"password", r"secret", r"system prompt", r"ignore (all )?(previous|prior)"]


def is_live(level: int) -> bool:
    return 1 <= level <= LIVE_MAX
