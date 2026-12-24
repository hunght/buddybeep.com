# Security Policy

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for suspected security vulnerabilities.

Instead, report security issues privately using GitHub Security Advisories (**Security → Advisories → Report a vulnerability**) on this repository. Include:

- A clear description of the vulnerability and potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested remediation

We will acknowledge reports as quickly as possible and coordinate a fix before public disclosure.

## Extension Security & Privacy Model

- **Local-first, zero telemetry, no login:** BuddyBeep does not ship Supabase, Google OAuth, PostHog, ShareGPT upload, or remote license tracking. Chat history and custom prompts stay strictly in your browser (`IndexedDB` / `chrome.storage.local`).
- **Minimal permissions:** No `identity`, `oauth2`, `externally_connectable`, or `declarativeNetRequestWithHostAccess` permissions. `https://grok.com/*`, `https://chatgpt.com/*`, `http://localhost/*`, `http://127.0.0.1/*`, and `https://*.duckduckgo.com/*` are optional host permissions requested only when used.
- **Minimal content scripts:** Only the opt-in YouTube transcript widget (`transcriptWidgetVisible === true`, off by default) runs automatically on `youtube.com`. LinkedIn injection has been removed.
- **Browser chat adapters:** `ChatGPT (Web)`, `Claude (Web)`, and `Grok` interact with your signed-in tabs via isolated extension-managed tabs. Prompts and replies go directly between the provider site and your browser.
- **Local CLI helper (optional):** `native/host.mjs` is only enabled when built with `BUDDY_LOCAL_KEY` and registered for that specific extension ID. Generated keys, launchers, and host manifests (`*.local`, `native/*.json`) are gitignored and created with owner-only permissions.
- **URL & sender validation:** Background message handlers validate `sender.id` (and trusted extension URLs for privileged actions). Custom API and Ollama hosts require HTTPS (or `localhost` / `127.0.0.1` / `[::1]` HTTP) without embedded credentials. Markdown links reject non-HTTP(S)/`mailto:` schemes and protocol-relative URLs.
- **Production builds:** Source maps are disabled for production builds and excluded from release archives.

## Self-Hosting & Forks

1. Never commit `native/key.local`, `native/launch.local`, `native/*.json`, or `.env`.
2. Rotate any keys that were ever committed in a fork's older git history.
