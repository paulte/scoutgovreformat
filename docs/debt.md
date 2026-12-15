# Technical debt

| ID | Impact | Trigger | Closure |
| --- | --- | --- | --- |
| D1 | HTML import rejects pastes above 12 Mi code units or 250,000 cells; the parser stops as soon as the cell limit is reached. Parsing is off the main thread with a ten-second deadline; responsiveness near the limits still depends on the device | Before increasing limits or supporting large datasets on slow devices | Benchmark synthetic HTML near the limits on the supported devices and chunk work if needed |
| D2 | Chromium checks cover local HTTP and disconnected HTML, including inert Scouts clipboard import. Hosted headers and injected scripts remain unverified | Before public launch | Repeat spec 002 on the release preview and verify the delivered headers |
| D4 | Release dependencies use moving major tags | Before enabling publication | Checkout is pinned in the automerge PR; pin Wrangler and lock its dependencies with reviewed integrity values |
| D6 | Actions lints workflows and runs tests, but does not write automatic formatting fixes | Before enforcing the lint check or publishing | Prove automated safe formatting on a trusted PR, failure on unfixable issues and fresh checks on the corrected SHA (DEV-4) |
| D7 | Strict branch rules are active, but dependency automerge stays disabled until eligible updates have relevant coverage | Before enabling any merge path | Verify the locked dependency install and meaningful update tests on an eligible PR, then prove a merge; build independent workflow/deployment coverage before automating those versions (AUTO-3/4) |
| D8 | Renovate proposes actionlint versions but does not refresh the four committed archive checksums | Before automating merges of verification-tool updates | Prove an update refreshes verified release checksums together and passes setup and the shared suite on the supported platforms |

D3 is closed: the inspection-only app no longer generates member-data files for spreadsheets. Reassess formula handling if a future spec introduces data export.
