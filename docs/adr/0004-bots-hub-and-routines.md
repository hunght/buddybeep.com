---
status: accepted
---

# Unified 3-pane Bots Hub and chrome.alarms Routines

To mirror the Grok Bot experience locally inside BuddyBeep without duplicating multi-bot navigation, the `/bots` workspace brings together a **Pinned Bots** grid (with a starred **Primary Bot**), a **Bot Roster**, a center conversation stage with live `@Bot` delegation and completion report cards, a collapsible right inspector (`Activity` | `Library`), and a quick switcher to 2–4 bot **Group Rooms** (`/group`).

Each **Bot** independently chooses its signed-in backing model (`Gemini`, `ChatGPT`, `Claude`, or `Grok`), giving users a multi-model team inside one extension. Scheduled **Routines** use Chrome's MV3 `alarms` permission (no install-time warning prompt), auto-run only while Chrome is open and host permission is already granted, cap auto-runs at 10 per day globally, and surface missed runs with a 1-click `Run now` trigger.
