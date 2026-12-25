# BuddyBeep v2.0.0 — Chrome Web Store & Edge Add-ons Listing

Ready-to-paste copy aligned with the current manifest, security model, and feature set.

---

## 1. Title & Short Description

- **Title (48 / 75 chars):**
  ```
  BuddyBeep: AI Battle Arena & Multi-AI Side Panel
  ```
- **Short Description (121 / 132 chars):**
  ```
  Chat with 2–4 AIs in Group Chat or pit ChatGPT, Claude, Gemini & Grok across 7 AI Battle modes & image arena. Zero login.
  ```

Localized versions of both fields are configured in `_locales/<lang>/messages.json` across all 13 supported locales (`en`, `de`, `es`, `fr`, `in`, `ja`, `pt_BR`, `pt_PT`, `ru`, `th`, `vi`, `zh_CN`, `zh_TW`).

---

## 2. Detailed Description

```text
Chat with 2–4 AIs together in one Group Chat room or pit ChatGPT, Claude, Gemini, and Grok head-to-head in the AI Battle Arena — no extra subscription, no API keys, no BuddyBeep account, and zero tracking.

BuddyBeep turns the AI tabs you are already signed into into a fast multi-AI workspace and Side Panel.

GROUP CHAT — 2, 3, OR 4 BOTS IN ONE ROOM
Inspired by collaborative AI teammate rooms:
• Run 2, 3, or 4 bots simultaneously inside one persistent Room (switch between 2/3/4 bots anytime).
• Toggle between Thread view (chronological shared room) and 2/3/4-column Grid view.
• Delta Shared Context ON by default — bots see recent teammate messages since their last turn without bloating inputs.
• Broadcast to everyone, target specific bots with @mention (e.g. @Claude), or hand off any reply in 1 click.
• Switch between Parallel (all reply together) and Relay Chain (sequential: Bot 1 → Bot 2 → Bot 3 → Bot 4), plus 1-click Discuss Round.
• Assign optional Specialist Roles (Researcher, Architect, Coder, Writer, Critic, Lead) or pick starter templates (2-Bot Pair, 3-Bot Team, 4-Bot All-Hands, Agent Squad with Tools ON). Duplicate providers allowed with unique @handles.
• Opt-in Participant Tools (7 built-in: ask_participant, handoff_to, write_note, read_notes, web_search, read_active_tab, capture_screenshot), persistent Room Scratchpad, bounded Hop Budget (default 3), and custom Streamable HTTP / JSON-RPC MCP Servers in Settings with mandatory 1-click approval for external/MCP calls.
• Every Room auto-saves locally with search and Markdown (.md) export.

BOTS HUB — YOUR OWN TEAM OF SPECIALIST BOTS
• Start with 4 ready-made bots (Buddy Chief, Idea Researcher, Code Architect, Launch Marketer) or create your own with a name, avatar, and instructions.
• Choose the AI behind each bot: Gemini, ChatGPT, Claude, or Grok.
• Type @ to delegate a task to another bot and get its report back in the same thread.
• Keep useful replies and notes in each bot's Library, and export any thread to Markdown (.md).
• Set up Routines that run every few hours, on weekdays, or daily. Routines are off until you turn them on, run only while Chrome is open, and are capped at 10 automatic runs per day. Missed one? Start it with Run now.

AI BATTLE ARENA — 7 INTERACTIVE MODES
Compare answers from two AI models side by side and crown a winner with local Elo ratings:
• Classic Duel — Send one prompt to two models and vote on the best answer.
• Image Arena — Compare two AI image generators side by side with lightbox zoom, PNG downloads, optional Blind Reveal, and an interactive Split Slider.
• Blind Arena — Model names are shuffled and masked as Contender A and B until you vote.
• AI Judge — Pick a third model to score Clarity, Accuracy, and Creativity (1–10) with a written verdict.
• Debate Ring — Pit Pro vs. Con through multi-round sparring and rebuttals.
• Speed Race — Live stopwatch tracking Time to First Token (TTFT), chars/sec, and a Fastest badge.
• Gauntlet — King-of-the-Hill mode that tracks win streaks and rotates challengers automatically.

Every battle auto-saves locally — including unvoted matches, multi-round debates, errors, and generated images — with full Replay Mode, search, Markdown (.md) export, rematch, and "Continue with winner".

MULTI-AI SIDE PANEL & ON-DEMAND CONTEXT
• Open BuddyBeep on any tab with Alt+B (Cmd+Shift+Y on Mac).
• Chat with Gemini, ChatGPT, Claude, and Grok, run AI Battle Arena, or open Group Chat (2–4 bots) right in the Side Panel.
• Attach images via file picker, clipboard paste, drag-and-drop, or visible-tab screenshot, and view or download generated images.
• Pull context on demand with @page, @youtube, or @screenshot chips.
• Jump anywhere fast with ⌘K Quick Jump, or transfer a thread with "Continue in…".

2026 PROMPT LIBRARY & /SLASH COMMANDS
• 33 curated 2026 prompts across Vibe Coding, Image Gen, Deep Research, Writing, Productivity, and Career & Learning — including Trending picks.
• Fill in {{variable}} placeholders with live preview, save Favorites, and create custom My Prompts (also available inline via /slash commands).
• Send any prompt directly to one model or launch a 2-model battle in one click.

PRIVACY-FIRST BY DESIGN
• Zero BuddyBeep login and zero telemetry.
• All chat history, Battle History, Elo stats, Group Chat Rooms, Bots Hub threads, Routines, Favorites, and custom prompts stay strictly in your browser (chrome.storage.local and IndexedDB).
• No mandatory host permissions and zero auto-injected content scripts. Site permissions are requested strictly on demand only for the AI providers you choose to use.
• Prompts and replies go directly between your browser and the AI provider sites.

SUPPORTED MODELS
• Gemini (gemini.google.com)
• ChatGPT (chatgpt.com)
• Claude (claude.ai)
• Grok (grok.com)

KEYBOARD SHORTCUTS
• Open / toggle Side Panel: Alt+B (Windows/Linux) · Command+Shift+Y (macOS)
• Quick Jump Command Palette: ⌘K / Ctrl+K
```

---

## 3. What's New (v2.0.0)

```text
• New Bots Hub: build a team of specialist bots, each backed by Gemini, ChatGPT, Claude, or Grok, with @ delegation, a per-bot Library, and optional scheduled Routines (off by default, max 10 automatic runs per day while Chrome is open).
• New Group Chat (2–4 bots): collaborate with Gemini, ChatGPT, Claude, and Grok in one persistent Room with Thread & 2/3/4-column Grid views, delta Shared Context, @mention routing, Parallel & Relay Chain modes, Discuss Round, Specialist Roles, and starter templates.
• New Participant Tools & MCP Servers: 7 built-in Room Tools (ask_participant, handoff_to, Scratchpad read/write, web search, active tab, screenshot), Agent Squad (Tools) template, inline Tool Call Cards, Hop Budget guardrails, and Settings → MCP Servers for Streamable HTTP / JSON-RPC servers with 1-click approval.
• Auto-saved Battle & Room history: every AI battle (including unvoted matches, multi-round debates, errors, and generated images) and every Group Chat Room now persists locally with Replay Mode, search, and Markdown (.md) export.
• New AI Battle Arena flagship app with 7 modes: Classic Duel, Image Arena (with interactive Split Slider, lightbox zoom & PNG downloads), Blind Arena, AI Judge, Debate Ring, Speed Race, and Gauntlet.
• Full image input/output support across chats, battles, and Group Chat rooms.
• Migrated Gemini and upgraded ChatGPT & Claude browser adapters with official SVG brand icons.
• Modernized 2026 Prompt Library with 33 curated prompts, Trending picks, {{variable}} fill-in modal, Favorites, and 1-click Battle launch.
• New Side Panel UX with @page, @youtube, and @screenshot on-demand context chips, ⌘K Quick Jump, and Command+Shift+Y shortcut on macOS.
• Removed obsolete Claude (Configured) and Ollama (Local) modes.
• Hardened security & privacy: zero login, zero telemetry, empty host_permissions, zero auto-injected content scripts, and optional per-site permissions only.
```

---

## 4. Chrome Web Store — Privacy Practices

- **Data Usage:** Select **"No, this extension does not collect or use user data."**
  - All data (chat history, Battle History, Elo leaderboard, Group Chat Rooms, Bots Hub threads, Routines and Library, Favorites, custom prompts, settings) is stored strictly locally in `chrome.storage.local` and `IndexedDB`.
  - No external BuddyBeep backend, no login, no analytics, no telemetry, and no third-party data transmission beyond the user's own direct requests to the AI sites they choose (`gemini.google.com`, `chatgpt.com`, `claude.ai`, `grok.com`), DuckDuckGo when they use web search, and any MCP server they configure and approve.
- **Limited Use Certifications:** Check all three standard certifications:
  1. I do not sell or transfer user data to third parties, outside of the approved use cases.
  2. I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
  3. I do not use or transfer user data to determine creditworthiness or for lending purposes.
- **Storage Disclosure:** Local browser storage only (`chrome.storage.local` and `IndexedDB`).

---

## 5. Chrome Web Store — Single Purpose & Permission Justifications

### Single Purpose Description
```text
BuddyBeep lets users chat with and compare multiple AI assistants (Gemini, ChatGPT, Claude, and Grok) side by side in a browser Side Panel, full-tab AI Battle Arena, 2–4 bot Group Chat rooms, and a Bots Hub of custom assistants using their own existing signed-in browser sessions, with all history, rooms, and prompts stored locally.
```

### Permission Justifications

- **`alarms`**
  ```text
  Schedules user-enabled recurring Bot Routines while Chrome is open (capped at 10 auto-runs per day, only for providers the user has already authorized).
  ```
- **`sidePanel`**
  ```text
  Displays BuddyBeep's multi-AI chat, AI Battle Arena, Group Chat, and Bots Hub interfaces in Chrome's Side Panel alongside the active web page.
  ```
- **`storage`**
  ```text
  Saves user preferences, enabled AI providers, custom prompts, favorites, Group Chat Rooms, Bots Hub threads and Routines, and local Elo stats strictly inside chrome.storage.local.
  ```
- **`unlimitedStorage`**
  ```text
  Prevents local storage eviction for full chat transcripts, auto-saved Battle History, Group Chat Rooms, and cached generated images stored in IndexedDB and chrome.storage.local.
  ```
- **`activeTab`**
  ```text
  Reads the current tab's URL, visible page content, YouTube transcript, or visible-tab screenshot only when the user explicitly triggers @page, @youtube, or @screenshot.
  ```
- **`scripting`**
  ```text
  Injects on-demand scripts only when the user initiates an AI request in an extension-managed provider tab or explicitly attaches @page / @youtube context from the active tab. No content scripts are auto-injected.
  ```
- **`contextMenus`**
  ```text
  Adds right-click context menu shortcuts to send selected text or actions to BuddyBeep's Side Panel or AI Battle Arena.
  ```
- **`optional_host_permissions` (`https://gemini.google.com/*`, `https://claude.ai/*`, `https://*.claude.ai/*`, `https://grok.com/*`, `https://chatgpt.com/*`, `https://*.duckduckgo.com/*`, `http://localhost/*`, `http://127.0.0.1/*`)**
  ```text
  Requested dynamically via user gesture only when the user enables or connects to a specific AI provider tab, web search, or user-configured local MCP server. Mandatory host_permissions is empty ([]). Prompts and responses remain strictly between the user's browser and the selected provider or MCP endpoint.
  ```

*(Note: `nativeMessaging` is excluded from Chrome Web Store and Edge Add-ons store builds; it is only included in optional self-built local CLI packages when `BUDDY_LOCAL_KEY` is set.)*

---

## 6. Store Visual Assets (`1280×800`, generated in `docs/store-screenshots/`)

1. [`01-ai-battle-arena.png`](store-screenshots/01-ai-battle-arena.png) — AI Battle Arena classic duel (Gemini vs Claude) with timing metrics and voting bar.
2. [`02-group-chat-thread.png`](store-screenshots/02-group-chat-thread.png) — 4-bot Group Chat (`@Gemini`, `@ChatGPT`, `@Claude`, `@Grok`) in Thread view.
3. [`03-bots-hub.png`](store-screenshots/03-bots-hub.png) — Bots Hub with `@` delegation report cards and enabled Routines.
4. [`04-image-arena-slider.png`](store-screenshots/04-image-arena-slider.png) — Image Arena with interactive Split Slider comparing two generated images.
5. [`05-prompt-library.png`](store-screenshots/05-prompt-library.png) — 2026 Prompt Library with Trending picks and domain filters.
