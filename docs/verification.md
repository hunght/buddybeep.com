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
