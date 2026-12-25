# BuddyBeep verification

After each implementation task, run `pnpm verify` from this repository before reporting success. Read [the verification guide](docs/verification.md). Run focused checks while editing. Add targeted coverage for changed behavior missing from the suite.

- Use the isolated test builds in `.verification/`. Keep the installed build, its key and everyday Chrome profiles untouched. The release script changes the version and clears build outputs. Never promote a build without an explicit request.
- Run relevant live checks only on approved dedicated QA accounts, with at most two prompts per provider per attempt and ten per local day. Never use personal profiles, reuse tokens, purchase usage, bypass browser restrictions or reset the budget. When access is blocked, continue independent checks.
- For reproducible implementation failures, investigate, fix the cause, rebuild and retest. Allow up to three repair attempts per task. Do not reset baselines to hide failures. Stop retrying an external blocker.
- The default diff is against HEAD plus untracked files. If work has already been committed or automatic selection misses a provider, run `pnpm verify:live` with the relevant provider IDs. Include all required results in the final assessment.
- Inspect the local HTML and JSON reports. Link the evidence and describe what passed, failed, was blocked or did not run. A scoped pass applies only to that scope. Never report a fully verified build with required checks missing or blocked. Distinguish synthetic app coverage, live adapter checks and a test of the installed extension.
