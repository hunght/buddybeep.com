<h1 align="center">BuddyBeep — AI Battle Arena, Group Chat & Multi-AI Side Panel</h1>

<div align="center">

**Zero login. Zero telemetry. Chat with 2–4 AIs together in Group Chat or pit ChatGPT, Claude, Gemini, and Grok head-to-head using your existing Chrome sessions.**

</div>

## ✨ Key Features

- **Bots Hub (3-Pane Specialist Team):** Grok Bot–style workspace (`/bots`) with a **Pinned Bots** grid (starred **Primary Bot**), **Bot Roster** with previews, per-bot backing models (`Gemini`, `ChatGPT`, `Claude`, `Grok`), floating **`@` Bot delegation picker** with cross-bot report cards, editable **`About`**, **Bot Library**, and **`chrome.alarms` Routines** (auto-runs while Chrome is open, 10/day safety cap, missed-run detection, and instant `Run now`).
- **Group Chat (2–4 Bots Together):** Inspired by Grok Bot group chats — collaborate with 2, 3, or 4 **Participants** in one persistent **Room** with **Thread** and **2/3/4-column Grid** views, **delta Shared Context**, broadcast & **`@mention`** routing, **Parallel** & **Relay Chain** execution, 1-click **`Discuss Round`** & **`Hand off to…`**, optional Specialist Roles (`Researcher`, `Architect`, `Coder`, `Writer`, `Critic`, `Lead`), starter templates (including **`Agent Squad (Tools)`**), and duplicate-provider support.
- **Participant Tools & MCP Servers:** Opt-in **Tools** toggle per Room with 7 built-in tools (`ask_participant`, `handoff_to`, `write_note`, `read_notes`, `web_search`, `read_active_tab`, `capture_screenshot`), collapsible **Room Scratchpad**, bounded **Hop Budget** (default 3), inline Tool Call Cards, and **Settings → MCP Servers** for user-configured Streamable HTTP / JSON-RPC MCP servers (all external/MCP calls require 1-click user approval).
- **AI Battle Arena (7 Modes):** Classic Duel, Image Arena (with lightbox zoom & interactive Split Slider), Blind Arena, AI Judge, Debate Ring, Speed Race (TTFT & chars/sec), and Gauntlet (King-of-the-Hill) — complete with a local Elo leaderboard and **auto-saved Battle History & Replay** (including unvoted battles, multi-round debates, and generated images).
- **Signed-in Browser Chat:** Use **Gemini**, **ChatGPT**, **Claude**, and **Grok** directly through your own signed-in Chrome tabs — no second subscription or API key required.
- **Image Input & Output:** Attach, paste, drag-and-drop, or screenshot images into chats, battles, and Group Chat rooms, and view or download AI-generated images side by side.
- **Side Panel + On-Demand Context:** Open anywhere (`Alt+B` / `Cmd+Shift+Y`) for single-bot chat, AI Battle Arena, or Group Chat (2–4 bots), attach `@page`, `@youtube`, or `@screenshot` on demand, plus `⌘K` Quick Jump and `"Continue in…"` handoff.
- **2026 Prompt Library & `/slash` Commands:** 33 curated 2026 prompts with `{{variable}}` fill-in modals, 1-click Battle launch, local Favorites, and custom My Prompts.
- **Local Markdown Export & Live Diagnostics:** Export chats, battles, and Group Chat rooms as `.md`, and verify live browser adapters at `app.html#/diagnostics`.
- **Optional Local CLI Chat (macOS):** Connect **Claude Code** and **ChatGPT (Codex)** via `native/host.mjs` (`node native/install.mjs`).

## 🔨 Build from Source

- `corepack enable`
- `pnpm install --ignore-scripts`
- For standard build: `pnpm exec vite build`
- For local CLI build (with `nativeMessaging`): `node native/install.mjs` (see `native/README.md`)
- Load the built folder (`dist` or `build/local-chat`) unpacked in `chrome://extensions` with Developer Mode enabled.

## 📚 Docs & Architecture

- [SECURITY.md](SECURITY.md) — permission model, vulnerability reporting, and privacy guarantees
- [GLOSSARY.md](GLOSSARY.md) — canonical product and verification terminology
- [docs/adr/0002-group-chat-room-model.md](docs/adr/0002-group-chat-room-model.md) — unified Room model and delta Shared Context decision
- [docs/adr/0003-participant-tool-runtime.md](docs/adr/0003-participant-tool-runtime.md) — `<buddy_tool>` protocol, Hop Budget, tiered approval, and MCP servers
- [docs/adr/0004-bots-hub-and-routines.md](docs/adr/0004-bots-hub-and-routines.md) — unified 3-pane Bots Hub and `chrome.alarms` Routines
- [docs/store-listing.md](docs/store-listing.md) — Chrome Web Store & Edge Add-ons submission copy and permission justifications
