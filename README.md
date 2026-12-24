<h1 align="center">BuddyBeep — Local-First Multi-AI Browser Assistant</h1>

<div align="center">

**Zero login. Zero telemetry. Use your existing AI accounts, BYOK API keys, or local Ollama models side-by-side.**

</div>

## ✨ Key Features

- **Signed-in Browser Chat:** Use **ChatGPT (Web)**, **Claude (Web)**, and **Grok** directly through your own Chrome session — no second subscription required.
- **Local CLI Chat (macOS optional):** Connect **Claude Code** and **ChatGPT (Codex)** via `native/host.mjs`.
- **Local Ollama / OpenAI-Compatible:** Point BuddyBeep at `http://localhost:11434` (Ollama, LM Studio, or llama.cpp) for completely private local chat.
- **BYOK API Support:** Bring your own keys for OpenAI-compatible APIs, Azure OpenAI, Claude API, Gemini API, and OpenRouter.
- **Configurable Compare Arena:** Pick any two enabled models in the Side Panel and send one prompt side-by-side.
- **"Continue in…" Handoff:** Hit a rate limit or want a second opinion? Transfer recent turns to another model in one click.
- **On-Demand Page & YouTube Context:** Grab the current article or YouTube transcript directly from the Side Panel (plus one-click visible-tab screenshot for vision models). The injected YouTube widget is opt-in and off by default.
- **Local Markdown Export (Obsidian-ready):** Copy or download any chat as `.md` with optional YAML frontmatter.
- **Local Prompt Library:** Create, edit, clone, and reuse custom prompts stored strictly in `chrome.storage.local`.
- **Live Browser Diagnostics:** Verify browser-chat adapters (`app.html#/diagnostics`) with redacted reports.

## 🔨 Build from Source

- `corepack enable`
- `pnpm install --ignore-scripts`
- For standard build: `npx vite build`
- For local CLI build (with `nativeMessaging`): `node native/install.mjs` (see `native/README.md`)
- Load the built folder (`dist` or `build/local-chat`) unpacked in `chrome://extensions` with Developer Mode enabled.

## 🔒 Security & Privacy

See [SECURITY.md](SECURITY.md) for the permission model, vulnerability reporting, and privacy guarantees.
