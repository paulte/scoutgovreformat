# Read test and coverage evidence

The README has two signals with different scopes:

- **Main CI and tests** is the [native GitHub Actions status badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge) for the verification workflow on a normal push to `main`. It does not report a Cloudflare deployment, production health, a PR result, or the separately scheduled macOS smoke.
- **Core lines @ commit** is the line percentage from a **recorded main verification job**, not live coverage. The badge includes the short commit so it stays honest after subsequent merges. The [snapshot data](badges/core-coverage.json) stores the full source commit and run/job IDs, plus measured lines, branches and functions. Initial source: [main run 49907494325, Linux verify](https://github.com/paulte/scoutgovreformat/actions/runs/49907494325/job/153811246426).

For the latest measurements, open [main verification runs](https://github.com/paulte/scoutgovreformat/actions/workflows/release.yml?query=branch%3Amain+event%3Apush), choose the latest passing **verify** job, and read **Core unit coverage** in the run summary. It lists the tested SHA, covered/total counts and floors for each metric. The scope is the five [core modules](../specs/038-core-unit-coverage.md), not browser or whole-app coverage. Playwright test results remain separate.

For coverage improvements, compare all three metrics using the same five files and pinned runner. Prefer cases such as real clipboard layout variations, missing renewal evidence across roles and the DBS expiry-day boundary. Treat PR results as preliminary; keep the README snapshot tied to a successful main run.

Refresh the snapshot in a docs PR when a new baseline is useful: copy the measurements and exact source IDs from a successful main run, update the source link and README alt text, then run `node scripts/coverage-badge.mjs` and `make prepare-pr`. Commit both the JSON and generated SVG. CI verifies the bytes match and never writes to the repository. No third-party badge provider, app permission or deployment secret is required.

Peer projects use different designs: [Vite](https://github.com/vitejs/vite/blob/main/README.md) shows native CI status; [Prettier](https://github.com/prettier/prettier/blob/main/README.md) uses a hosted coverage service. For this repo, a native status and a labelled snapshot avoid new credentials and avoid treating expiring, authenticated Actions artifacts as public images. The [Node test reporter](https://nodejs.org/api/test.html#event-testcoverage) supplies live per-run measurements without rerunning tests.

## Browser source-coverage experiment (D10)

From the repository root, use the Node version in `.nvmrc` and install the locked development dependencies with `npm ci --ignore-scripts`. Run:

```sh
make build
node scripts/browser-coverage-preflight.mjs
node --test scripts/browser-coverage-preflight.check.mjs
```

The local preflight rebuilds page and embedded worker with external source maps held only in memory. It verifies the mapped executable bytes against the built asset, accounts for the licence-notice prefix, and lists mapped first-party modules separately by execution context. Third-party code is excluded. An altered page or worker fails rather than reporting misleading offsets. This is mapping evidence, not a browser run, a coverage percentage, or proof that any line ran. Nothing is written to the shipped asset.

To complete [D10](debt.md#open-technical-debt), capture precise Chromium execution ranges in the page and the dedicated blob-worker debugger targets, including before the app terminates a worker. First calibrate with a synthetic page/worker fixture whose branches and an unexecuted in-scope module are known. Fail if a worker that should execute has no attributable range data. Then map ranges to original sources, define the denominator including unexecuted in-scope modules, and keep page and worker reports separate so a shared source file is not counted twice in an aggregate. The Playwright page coverage API alone is not evidence of dedicated worker execution. Keep D10 open and do not add a browser badge or required threshold until those checks work.
