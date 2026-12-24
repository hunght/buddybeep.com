# BuddyBeep local chat on macOS

Choose **ChatGPT (Web)**, **Claude (Web)** or **Grok** for text chat through your signed-in Chrome profile. BuddyBeep opens a background tab on the selected site. Allow site access if prompted and leave that tab open for follow-ups. A new conversation starts in a fresh tab. Closing BuddyBeep can end the connection to the previous tab. Chat history and usage limits follow the site account. No API key or CLI is needed for these three choices.

After updating, reload the unpacked extension in `chrome://extensions` and reopen BuddyBeep. If you saved a custom provider list, enable the new options under Settings → Chatbots. **Claude (Configured)** keeps the previous Claude mode settings.

**ChatGPT (Codex)** and **Claude Code** use the installed command-line tools. The two local options use text only. Replies appear when the command finishes. Up to five previous exchanges from the current session accompany the message. Closing the panel resets that context even if saved messages remain visible.

1. Install Node.js 22, pnpm 9, Claude Code and Codex CLI. Sign in using `claude auth login` and `codex login` with ChatGPT.
2. From the extension root run `pnpm install --ignore-scripts --frozen-lockfile` and `node native/install.mjs`.
3. Open `chrome://extensions`, enable Developer mode and load `build/local-chat` unpacked. Click Gemini in the Chat tab to switch providers.

The installer generates a separate extension ID and registers a Chrome native messaging host for that ID only. Keep the project in place. Rerun the installer after moving the project or changing CLI paths and reload the unpacked extension. Regular Vite builds omit native messaging. The local build has separate Chrome storage and the original extension's Google OAuth client may require registration of the local ID.

Messages and any included page content go to the selected provider through its CLI and count toward account usage. The helper starts each command in a temporary directory with shell tools disabled. It does not provide project editing. Stop cancels the local process.

Run `node --experimental-strip-types --test native/host.test.mjs src/app/bots/browser-chat/page.test.mjs` to test without using either account. To uninstall, remove the unpacked extension and delete `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.buddybeep.localchat.json`.

## Live browser diagnostics

Reload the unpacked extension, reopen the full app, and select **Diagnostics** in the sidebar. Choose **Run test** for ChatGPT (Web), Claude (Web), or Grok. Each run uses the same browser chat adapter as normal messages and starts a separate conversation. Leave the app and provider tab open while the test runs.

The first prompt requests a random three-digit number. The second asks the provider to increment its previous answer. A pass requires both completed replies to match exactly. The provider may save the conversation and count both requests toward usage. Cancel stops further testing without deleting sent messages. Close the provider tab yourself when finished.

**Copy report** includes only provider IDs, status, step, failure category and elapsed time. Results stay in the panel until you leave it. A pass checks the active browser session and follow-up behavior. It does not identify which account is signed in.
