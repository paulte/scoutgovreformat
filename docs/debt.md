# Technical debt

| ID | Impact | Trigger | Closure |
| --- | --- | --- | --- |
| D1 | Large pastes may freeze the tab | Before supporting large datasets | Benchmark synthetic files and define tested bounds or use a worker |
| D2 | Static privacy checks cannot detect every runtime leak | Before public launch | Complete and record the browser checks in spec 002 and automate network assertions |
| D3 | CSV formulas may execute in spreadsheets | Before supporting untrusted spreadsheet workflows | Specify opt-in neutralisation and test value preservation |
| D4 | Release dependencies use moving major tags | Before enabling publication | Checkout is pinned in the automerge PR; pin Wrangler and lock its dependencies with reviewed integrity values |
| D5 | `main` is not yet protected and does not require status checks | Before relying on merge gates | Verify compatible private-repo plan and enable PR-only protected main with required tests and lint; confirm effective rules without changing visibility or paying without approval |
| D6 | Actions verifies tests when enabled but does not lint or auto-fix | Before enforcing the lint check or publishing | Prove automated safe formatting on a trusted PR, failure on unfixable issues and fresh checks on the corrected SHA (DEV-4) |
| D7 | Dependency automerge is disabled until true coverage and strict branch rules exist | Before enabling any merge path | Verify strict GitHub rules, locked dependency installation and meaningful update tests, then prove an eligible merge; build independent workflow/deployment coverage before automating those versions (AUTO-3/4) |
