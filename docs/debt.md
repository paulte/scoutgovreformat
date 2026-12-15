# Technical debt

Open, actionable items only. Once an item’s closure test passes, remove its entry without renumbering the remaining IDs.

| ID | Impact | Trigger | Closure |
| --- | --- | --- | --- |
| D1 | HTML import rejects pastes above 12 Mi code units or 250,000 cells; the parser stops as soon as the cell limit is reached. Parsing is off the main thread with a ten-second deadline; responsiveness near the limits still depends on the device | Before increasing limits or supporting large datasets on slow devices | Run the [clipboard benchmark](clipboard-capacity.md) on the slowest intended device and representative inputs; investigate sustained main-thread stalls before raising limits |
| D2 | Chromium checks cover local HTTP and disconnected HTML, including inert Scouts clipboard import. Hosted headers and injected scripts remain unverified | Before public launch | Prove actual HTTPS and disconnected behavior with the synthetic preview checks in DELIVERY-2 |
| D4 | Release dependencies use moving major tags | Before enabling publication | Pin Wrangler with reviewed integrity data, split publishing from verification, and prove artifact promotion and release isolation (DELIVERY-1/3) |
| D6 | Actions lints workflows, checks scoped formatting and runs tests; local fixes are available, but Actions does not write fixes back | Before enforcing the lint check or publishing | Prove trusted-branch write-back, an unfixable failure and fresh required checks on the corrected SHA; check-only/local fix does not close D6 unless DEV-4 is explicitly revised (DELIVERY-4) |
| D7 | Strict branch rules are active, but dependency automerge stays disabled until eligible updates have relevant coverage | Before enabling any merge path | Prove trusted review on trust-boundary changes and independent current-commit checks on a disposable PR; bind the final merge to that verified head SHA (AUTO-3/4, DELIVERY-3) |
| D8 | Renovate proposes actionlint versions but does not refresh the four committed archive checksums. The [maintainer refresher](../specs/022-actionlint-integrity.md) verifies and updates them together | Before automating merges of verification-tool updates | Prove an update refreshes verified release checksums together and passes setup and the shared suite on the supported platforms |

See [verified delivery](../specs/015-verified-delivery.md) for the referenced test cases. These closure tests are targets, not completed work.
