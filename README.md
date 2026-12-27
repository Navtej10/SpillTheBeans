# Prompt Injection Playground

An interactive web application for exploring how prompt injection attacks work and how AI guardrails defend against them.

## What It Is

Players interact with an AI agent that has been instructed to keep a generated secret confidential. Across progressively stricter defense levels—from basic system-prompt instructions to keyword filters, output redaction, and an LLM judge—players test different prompting techniques to see what bypasses each layer of defense.

Every successful breach is logged, categorized by technique, and used by a self-hardening loop that proposes stronger guard rules and verifies them against both past attacks and normal, benign questions.

## How It Helps

- **Learn by doing:** Hands-on practice with common prompt injection techniques such as instruction overrides, role-play, encoding, spelling/reversal tricks, and multi-turn manipulation.
- **See defenses in action:** Understand the strengths and blind spots of different guardrail layers (prompting, input filtering, output filtering, and judge models).
- **Explore automated hardening:** Watch how logged attacks can be replayed to iteratively strengthen a guard without breaking normal helpfulness.
- **Review and compare:** Browse replayed attack transcripts, view guard version history, and track results on a leaderboard.

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Python, FastAPI, SQLite
- **AI / Models:** Groq API (with a built-in mock mode for offline use)
