# Security Policy

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for suspected security vulnerabilities.

Instead, report security issues privately using GitHub Security Advisories (**Security → Advisories → Report a vulnerability**) on this repository. Include:

- A clear description of the vulnerability and potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested remediation

We will acknowledge reports as quickly as possible and coordinate a fix before public disclosure.

## Extension Security & Privacy Model

- **Local-first, zero telemetry, no login:** BuddyBeep does not ship Supabase, Google OAuth, PostHog, ShareGPT upload, or remote license tracking. Chat history, auto-saved Battle History (`buddybeep_battle_stats_v1`), Group Chat Rooms (`buddybeep_group_chat_v1`), Bots Hub threads/routines/library (`buddybeep_bot_hub_v1`), optional MCP Server configs (`buddybeep_mcp_servers_v1`), and custom prompts stay strictly in your browser (`IndexedDB` / `chrome.storage.local`).
- **Minimal permissions:** No `identity`, `oauth2`, `externally_connectable`, or `declarativeNetRequestWithHostAccess` permissions. `host_permissions` is empty (`[]`). `alarms` is used strictly for user-enabled Bot **Routines** (runs only while Chrome is open with a 10 auto-run/day cap and never requests host permissions in the background). `https://gemini.google.com/*`, `https://claude.ai/*`, `https://*.claude.ai/*`, `https://grok.com/*`, `https://chatgpt.com/*`, `https://*.duckduckgo.com/*`, `http://localhost/*`, and `http://127.0.0.1/*` are optional host permissions requested only on demand via user gesture (the loopback origins are used strictly when connecting a local MCP server).
- **Minimal content scripts:** Zero auto-injected content scripts (`content_scripts` removed). Page text, YouTube transcripts, and visible-tab screenshots are read strictly on demand via `activeTab` and `scripting` when triggered by the user.
- **Browser chat adapters:** **Gemini**, **ChatGPT**, **Claude**, and **Grok** interact with your signed-in tabs via isolated extension-managed tabs. Prompts and replies go directly between the provider site and your browser.
- **Local CLI helper (optional):** `native/host.mjs` is only enabled when built with `BUDDY_LOCAL_KEY` and registered for that specific extension ID. Generated keys, launchers, and host manifests (`*.local`, `native/*.json`) are gitignored and created with owner-only permissions.
- **URL & sender validation:** Background message handlers validate `sender.id` (and trusted extension URLs for privileged actions). MCP server endpoints require HTTPS (or `localhost` / `127.0.0.1` / `[::1]` HTTP) without embedded credentials, and every external/MCP tool call requires 1-click user approval inside Group Chat. Markdown links reject non-HTTP(S)/`mailto:` schemes and protocol-relative URLs, and rendered images are validated with `sanitizeImageSrc`.
- **Production builds:** Source maps are disabled for production builds and excluded from release archives.

## Self-Hosting & Forks

1. Never commit `native/key.local`, `native/launch.local`, `native/*.json`, or `.env`.
2. Rotate any keys that were ever committed in a fork's older git history.
