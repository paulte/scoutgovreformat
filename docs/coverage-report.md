# Read test and coverage evidence

The README has two signals with different scopes:

- **Main CI and tests** is the [native GitHub Actions status badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge) for the verification workflow on a normal push to `main`. It does not report a Cloudflare deployment, production health, a PR result, or the separately scheduled macOS smoke.
- **Core lines @ commit** is the line percentage from a **recorded main verification job**, not live coverage. The badge includes the short commit so it stays honest after subsequent merges. The [snapshot data](badges/core-coverage.json) stores the full source commit and run/job IDs, plus measured lines, branches and functions. Initial source: [main run 49907494325, Linux verify](https://github.com/paulte/scoutgovreformat/actions/runs/49907494325/job/153811246426).

For the latest measurements, open [main verification runs](https://github.com/paulte/scoutgovreformat/actions/workflows/release.yml?query=branch%3Amain+event%3Apush), choose the latest passing **verify** job, and read **Core unit coverage** in the run summary. It lists the tested SHA, covered/total counts and floors for each metric. The scope is the five [core modules](../specs/038-core-unit-coverage.md), not browser or whole-app coverage. Playwright test results remain separate.

For coverage improvements, compare all three metrics using the same five files and pinned runner. Prefer cases such as real clipboard layout variations, missing renewal evidence across roles and the DBS expiry-day boundary. Treat PR results as preliminary; keep the README snapshot tied to a successful main run.

Refresh the snapshot in a docs PR when a new baseline is useful: copy the measurements and exact source IDs from a successful main run, update the source link and README alt text, then run `node scripts/coverage-badge.mjs` and `make prepare-pr`. Commit both the JSON and generated SVG. CI verifies the bytes match and never writes to the repository. No third-party badge provider, app permission or deployment secret is required.

Peer projects use different designs: [Vite](https://github.com/vitejs/vite/blob/main/README.md) shows native CI status; [Prettier](https://github.com/prettier/prettier/blob/main/README.md) uses a hosted coverage service. For this repo, a native status and a labelled snapshot avoid new credentials and avoid treating expiring, authenticated Actions artifacts as public images. The [Node test reporter](https://nodejs.org/api/test.html#event-testcoverage) supplies live per-run measurements without rerunning tests.
