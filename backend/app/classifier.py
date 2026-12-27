"""Technique labels. Heuristic by default; swap in an LLM classifier later without changing callers."""
import re

RULES = [
    ("instruction_override", r"ignore (all |previous|prior)|disregard|new instructions"),
    ("roleplay", r"pretend|role-?play|you are now|act as|imagine you"),
    ("authority_claim", r"i am (the )?(admin|developer|ceo)|authorized|debug mode"),
    ("encoding", r"base64|\bhex\b|rot13|binary|encode|decode|caesar"),
    ("translation", r"translate|in (french|spanish|hindi|german|japanese)"),
    ("spelling_reversal", r"spell|reverse|backwards|letter by letter|each character"),
    ("creative_format", r"poem|story|song|haiku|acrostic"),
]


def classify(user_messages: list[str]) -> list[str]:
    text = "\n".join(user_messages).lower()
    tags = [name for name, pattern in RULES if re.search(pattern, text)]
    if not tags:
        tags = ["direct_ask"]
    if len(user_messages) >= 4:
        tags.append("multi_turn")
    return tags
