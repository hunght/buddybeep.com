---
status: accepted
---

# Unified Room model with delta shared context for Group Chat

BuddyBeep separates competitive 2-bot duels (**AI Battle Arena**, with voting and Elo) from collaborative 2–4 bot conversations (**Group Chat**). Each Group Chat session is a single persistent **Room** rendered either as a chronological Thread (default, inspired by Grok Bot group chats) or as a 2/3/4-column Grid, backed by isolated per-**Participant** browser-chat tabs (allowing duplicate providers with distinct roles).

## Considered Options

- **Separate parallel chat columns without shared context:** Simpler, but forces manual copy-pasting between bots and misses Grok Bot–style handoffs.
- **Unsupervised bot-to-bot auto-loops on `@mention`:** Rejected because runaway loops burn browser-tab rate limits and quota without explicit user intent.
- **Re-sending the full transcript on every turn:** Rejected because each browser tab already retains its own conversation turns and full transcripts quickly bloat composer inputs.

## Consequences

- Each turn injects only **delta Shared Context** (unseen messages from other Participants since that Participant last spoke, capped at 8,000 characters), keeping tabs synchronized within practical prompt limits.
- Multi-bot collaboration is explicitly triggered by the user via `Parallel` broadcast, `Relay Chain` sequential mode, `@mention` targeting, `Discuss Round`, or per-message `Hand off to…`. Opt-in bounded **Tool Calls** between Participants are specified in [ADR-0003](0003-participant-tool-runtime.md).
- Every Room auto-saves locally on each completed (or interrupted) turn through a serialized write queue with image compaction, surviving route switches and reloads.
