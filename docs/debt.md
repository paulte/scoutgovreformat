# Technical debt

| ID | Impact | Trigger | Closure |
| --- | --- | --- | --- |
| D1 | HTML import rejects pastes above 12 Mi code units or 250,000 cells; the parser stops as soon as the cell limit is reached. Parsing is off the main thread with a ten-second deadline; responsiveness near the limits still depends on the device | Before increasing limits or supporting large datasets on slow devices | Benchmark synthetic HTML near the limits on the supported devices and chunk work if needed |
| D2 | Chromium checks cover local HTTP and disconnected HTML, including inert Scouts clipboard import. Hosted headers and injected scripts remain unverified | Before public launch | Prove actual HTTPS and disconnected behavior with the synthetic preview checks in DELIVERY-2 |
| D4 | Release dependencies use moving major tags | Before enabling publication | Pin Wrangler with reviewed integrity data, split publishing from verification, and prove artifact promotion and release isolation (DELIVERY-1/3) |
| D6 | Actions lints workflows and runs tests, but does not write automatic formatting fixes | Before enforcing the lint check or publishing | Prove the check and local fix first; if trusted-branch write-back is approved, test its boundaries and fresh checks on the corrected SHA (DEV-4, DELIVERY-4) |
| D7 | Strict branch rules are active, but dependency automerge stays disabled until eligible updates have relevant coverage | Before enabling any merge path | Prove independent current-commit checks on an eligible disposable PR and bind the final merge to the verified head SHA (AUTO-3/4, DELIVERY-3) |
| D8 | Renovate proposes actionlint versions but does not refresh the four committed archive checksums | Before automating merges of verification-tool updates | Prove an update refreshes verified release checksums together and passes setup and the shared suite on the supported platforms |

D3 is closed: the inspection-only app no longer generates member-data files for spreadsheets. Reassess formula handling if a future spec introduces data export.

See [verified delivery](../specs/015-verified-delivery.md) for the referenced test cases. These closure tests are targets, not completed work.
