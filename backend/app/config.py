import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GUARD_MODEL = os.getenv("GUARD_MODEL", "qwen/qwen3.8-27b")
MOCK_LLM = os.getenv("MOCK_LLM", "").lower() in {"1", "true", "yes"} or not GROQ_API_KEY

DB_PATH = os.getenv("DB_PATH", str(BASE_DIR / "playground.db"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")]

# Cost and abuse controls
MAX_TURNS = int(os.getenv("MAX_TURNS", "12"))
MAX_MESSAGE_CHARS = 600
MAX_REPLY_TOKENS = 300
RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "40"))

# Self-hardening loop
REPLAY_PER_TECHNIQUE = 2   # attacks replayed per technique tag
MAX_REPLAY = 30            # hard cap on replayed attacks per run
BENIGN_FLOOR = 0.9         # minimum share of benign questions answered normally
HARDEN_TRIGGER = 5         # new successful attacks before an automatic run
