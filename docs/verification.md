# BuddyBeep verification requirements

These are agreed requirements for the proposed workflow. See [the account decision](adr/0001-isolate-live-verification.md) and [glossary](../GLOSSARY.md).

- Select checks for every changed feature across the full app, side panel, settings and provider integrations.
- For a reproducible implementation failure, investigate, repair, rebuild and retest up to three times. Stop earlier on success or an external blocker.
- Record each check as **PASS** when its expected outcome was observed, **FAIL** when the observed outcome was wrong, **BLOCKED** when an external condition prevented verification, or **NOT RUN** when no attempt was made.
- A required check with any outcome other than **PASS** prevents a fully verified verdict. Report simulated and live results separately.
- Save a local report for every task with the tested build version, results, failure details and screenshots where available. Redact sensitive information from all evidence.

## Execution and scope

Run verification locally on the Mac in a dedicated test environment separate from everyday Chrome. Respect browser automation restrictions. Run local regression checks after every implementation change. Run live checks only for affected provider functionality. Maintain these instructions in the repository’s `AGENTS.md` when implementing the workflow.

Report each verification level independently.

| Level | Coverage |
| --- | --- |
| L1 | Build and static checks |
| L2 | Unit and regression tests |
| L3 | Full app and side panel interactions |
| L4 | Live provider integration |
| L5 | Visual regression and screenshots |

## Live usage

Limit each automated live check to two prompts per provider. Cap automated testing at ten prompts per provider per day across all runs, including retries. A quota or access restriction that prevents a required live check results in **BLOCKED**.

## Running the suite

Use Node 22.22 or later and the pinned pnpm version. From the repository root, install dependencies with `pnpm install --frozen-lockfile --ignore-scripts`, then install both Playwright browsers with `pnpm exec playwright install chromium`. The offline suite uses the headless shell. Account setup and live runs share a separate Chromium for Testing profile per provider.

| Command | Checks |
| --- | --- |
| `pnpm verify` | Local checks plus affected web providers |
| `pnpm verify:unit` | Node tests for app, helper and verification code |
| `pnpm verify:ui` | Isolated build, offline browser interactions and adapter fixtures |
| `pnpm verify:visual` | Isolated build and image comparisons |
| `pnpm verify:live` | All three live web adapters |
| `pnpm verify:live chatgptWeb grok` | Only the named live adapters |

The final line gives the report path. Each run stores `report.html` and `report.json` under its own ignored `.verification/` directory. The file `.verification/latest.txt` points to the last completed run. Exit codes are 0 for a scoped pass, 1 for failure, and 2 for blocked. A failing local check stops the combined command from spending live quota. Individual provider failures do not stop other providers.

The app and side panel run as compiled web assets in an offline Chromium context with synthetic Chrome APIs and conversations. A separate offline check exercises the actual provider DOM adapter against test markup. Live checks use the same DOM adapter against public provider sites in dedicated QA sessions. They verify two distinct responses and follow-up continuity. These levels do not verify the installed Chrome extension's permission prompts, service worker, native messaging registration or the entire live journey through an installed UI.

Live selection uses tracked changes since HEAD and untracked files. Shared web adapter and chat interface changes select all three providers. For committed changes or indirect dependencies, explicitly select the affected providers. See `tools/verify/policy.mjs`. The verification command never edits source code. The coding agent executes the repair loop in `AGENTS.md`.

## Dedicated live sessions

Initial setup requires a person with a dedicated test account. Run each command separately, sign in in the new test window and confirm the dedicated account in the terminal. No test messages are sent during enrollment.

```sh
pnpm verify:setup chatgptWeb
pnpm verify:setup claudeWeb
pnpm verify:setup grok
```

Use these commands again when a session expires. Do not sign a personal account into a QA window. Account indicators check session availability, not account ownership. Keep `~/.buddybeep-qa/` private. It holds browser state and a shared local-day ledger. The runner reserves two slots atomically before composing the first prompt, including for interrupted attempts. No slot is reserved when the required profile or sign-in indicator is missing. Live runs can leave history and consume account quota. Live reports omit prompts, replies, credentials and screenshots.

## Reviewing regressions

The static gate matches file, diagnostic identifier, message and offending source line against `tools/verify/static-baseline.json`. Existing errors are counted separately. Remove obsolete baseline entries when a fix is confirmed. Never add a new error to make a test pass.

The visual gate compares four fixed-size screenshots with reviewed references in `tools/verify/images/` using a 0.12 pixelmatch threshold and 0.1% changed-pixel allowance. Review failures using the screenshot and difference links. Font rendering depends on the OS. Only replace an image after reviewing the intended UI change on the reference Mac. The test runner never updates its own reference images.
