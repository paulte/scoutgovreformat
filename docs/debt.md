# Technical debt

| ID | Impact | Trigger | Closure |
| --- | --- | --- | --- |
| D1 | Large pastes may freeze the tab | Before supporting large datasets | Benchmark synthetic files and define tested bounds or use a worker |
| D2 | Static privacy checks cannot detect every runtime leak | Before public launch | Complete and record the browser checks in spec 002 and automate network assertions |
| D3 | CSV formulas may execute in spreadsheets | Before supporting untrusted spreadsheet workflows | Specify opt-in neutralisation and test value preservation |
| D4 | Release dependencies use moving major tags | Before enabling publication | Checkout is pinned in the automerge PR; pin Wrangler and lock its dependencies with reviewed integrity values |
| D6 | Actions lints workflows and runs tests, but does not write automatic formatting fixes | Before enforcing the lint check or publishing | Prove automated safe formatting on a trusted PR, failure on unfixable issues and fresh checks on the corrected SHA (DEV-4) |
| D7 | Strict branch rules are active, but dependency automerge stays disabled until eligible updates have relevant coverage | Before enabling any merge path | Verify the locked dependency install and meaningful update tests on an eligible PR, then prove a merge; build independent workflow/deployment coverage before automating those versions (AUTO-3/4) |
