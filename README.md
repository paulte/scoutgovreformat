# scoutgovernanceweb

[![Main CI and tests](https://github.com/paulte/scoutgovreformat/actions/workflows/release.yml/badge.svg?branch=main&event=push)](https://github.com/paulte/scoutgovreformat/actions/workflows/release.yml?query=branch%3Amain+event%3Apush)
[![Core line coverage snapshot: 97.37% at 16b202b](docs/badges/core-coverage.svg)](docs/coverage-report.md)
[![Main npm dependency audit](https://github.com/paulte/scoutgovreformat/actions/workflows/dependency-audit.yml/badge.svg?branch=main)](docs/dependency-automerge.md#main-npm-dependency-audit)

**Main CI and tests** is GitHub's status for verification on pushes to `main`, not Cloudflare deployment status. The **core line coverage** badge is a measured, commit-labelled snapshot; open the latest successful `verify` run's summary for current lines, branches and functions.

**Main npm dependency audit** is the last audit of the two npm lockfiles on `main`; it is not a clean bill of health for all third-party components.

## Import from Scouts

Open **Governing scout membership information** to turn the table from David's Scout Membership System Tweaks Tampermonkey script into a timeline.

1. [Run the Tampermonkey script](https://greasyfork.org/en/scripts/536334-scouts-membership-system-uk-tweaks). If this is your first time, install the Tampermonkey browser extension, then add the Scouts script from the linked page. If you already have the Scouts script, skip to step 2.
2. Go to [scouts.org.uk](https://scouts.org.uk), sign in and open **My Membership**.
3. Click **Role Report**.
4. Select these additional options:
   - **Read Detailed learning**
   - **Read disclosure information**
   - **Use calendar for expired**
   - **Show expiry dates**
   - **Show DBS status**
   - **Use colour**
   - **Show days to expiry**
5. Select your unit and click **Run Report**.
6. When the report finishes, click **Copy to Clipboard**.
7. Paste into **Paste your data here**. The app validates the source and automatically shows the governance timeline.
8. Select a column heading to sort and select it again to reverse the direction. Open **Filter…** below any heading to pick a value from the report, or choose **Search…** to type your own filter. Filters combine across columns. **Requirement** names what is governed. Use **Clear filters** to show all entries without changing the sort. If the timeline is wider than your screen, Tab to its scroll area and use the arrow keys. Check **Needs review** for missing or conflicting evidence before acting. Nothing is exported or saved. The [report provenance](specs/036-report-provenance.md) shows the calculation date and report counts; expand the last **Explanation** column to see how a due date was derived. **Due Window** sorts by urgency. **How far away** shows the date in DD/MM/YYYY above the relative time; the table opens with the oldest due date first.

If you see **Missing column(s)**, check that all the options above are selected, rerun the report, then copy and paste the whole table again.

For sensitive records, use the reviewed offline edition disconnected. It shows the same setup instructions as plain text; use the links above when you prepare the report online. Use only synthetic data in tests, issues and support. See [clipboard import](specs/011-scouts-clipboard.md) and the [reporting spec](specs/033-governance-reporting.md). To update governance rules, edit `site/governance-rules.json` and run the reporting tests and a local build. Never add actual membership records to the repository.

### Check the inspection steps

Choose **Enable debug** before pasting. Pasting starts validation immediately, with Debug on or off. With Debug on, the screen log reports the paste size, sampled names and running totals, then summarizes the full source. The final line reports how many rows were processed and how long it took from paste to timeline. Unit and scoped-team counts describe what the source supplied, not compliance. It writes no files or console output. Turning it off, clearing, navigating or replacing the paste erases earlier source details. See [spec 023](specs/023-inspection-debug.md).

Debug starts off. The panel keeps the latest 50 lines in this tab. **Disable debug** erases the log while keeping the timeline. **Clear data** also removes the timeline and switches debug off. See [the diagnostics decision](docs/decisions/0006-private-debug.md).

## Local use

Open the repository folder in VS Code and choose **Terminal → New Terminal**, or use any terminal. Run the commands below from the folder containing `package.json`. Use synthetic data only for testing. See the [local testing guide spec](specs/010-local-testing-guide.md).

### Make shortcuts

From the repository root, run `make verify` once after cloning. This performs the same clean install, setup and tests as GitHub Actions. Use `make test` after edits. Install Node and npm alongside the tools below. The shared suite tests the [Make shortcuts](specs/032-make-commands.md), so even a direct `npm test` requires GNU Make. If your Node version differs from `.nvmrc`, Make uses npm to download or reuse the pinned runtime for the command. Your global Node installation stays unchanged.

| Command       | Purpose                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `make`        | Show the command list                                                                            |
| `make setup`  | Install dependencies and test tools without running tests                                        |
| `make verify` | Run `sh scripts/verify-clean.sh` including a clean install                                       |
| `make test`   | Run `npm test` with the installed tools                                                          |
| `make format` | Apply `npm run format:fix` to eligible tracked files. Stage new files first and review the diff  |
| `make dev`    | Build and serve at [localhost](http://127.0.0.1:8181/). Use `make dev PORT=8182` if busy         |
| `make build`  | Rebuild both editions without starting a server                                                  |
| `make clean`  | Remove only `site/app.bundle.mjs` and `site/offline.html`. Keep dependencies and staged releases |

The preview does not watch files. After JavaScript changes, run `make build` in another terminal and refresh the page. Stop the server with **Ctrl+C**. The underlying commands below also work without the Make shortcuts.

### Verify before merge

Use the exact Node version in [`.nvmrc`](.nvmrc), plus Git, curl, tar and shasum on macOS or Linux x64/arm64. From a fresh checkout, use `nvm install && nvm use` (or select the same exact release in your version manager), then run the shared clean setup and verification command.

```sh
npm ci --ignore-scripts
npm run setup
```

Setup downloads verified actionlint and pinned Playwright Chromium and WebKit. On minimal local Linux systems, install browser libraries with `./node_modules/.bin/playwright install-deps chromium webkit` if needed.

After each change, save your files and run the full suite.

```sh
npm test
```

The suite starts its own temporary server on a free port. You can leave a manual preview running. A successful run exits with code 0 and ends with both browser checks.

```text
VERIFY-3 passed local HTTP
VERIFY-3 passed disconnected HTML
A11Y-3 passed: WebKit disconnected clipboard and keyboard
```

The required **`verify`** job in [Verify and publish](.github/workflows/release.yml) runs both browser engines on Linux. Chromium covers the full HTTP and disconnected flows; WebKit covers the disconnected clipboard and keyboard journey. The same shared suite gates PRs and Dev candidate staging.

[macOS WebKit smoke](.github/workflows/macos-smoke.yml) runs the focused journey daily at 06:23 UTC and on demand from `main`. It can queue or fail without holding merges or Dev releases. It tests a second OS, not native Safari. Enable [GitHub Actions failure notifications](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications) for the account responsible for the schedule; GitHub normally notifies the actor who last changed the cron (or re-enabled it). No external alerting service is used.

The command rejects runtime drift before installing from the lockfile. It then runs `npm run setup` and `npm test`, which check dependencies, workflows, docs, the offline build, syntax, Node behavior and both browser flows. See [decision 0003](docs/decisions/0003-shared-verification.md).

### Unit coverage

Run `npm run test:coverage` for the unit tests and their coverage table. The same gate runs once as part of `npm test`. It requires 95% lines, 90% branches and 95% functions across the parser, input limits, model, date handling and governance rules. This does not measure browser, end-to-end or whole-repository coverage. The Main CI badge reports verification on pushes to `main`; the separate coverage badge is a commit-labelled snapshot. Use the verification log for current coverage and missed lines. Neither badge reports deployment status. See [spec 038](specs/038-core-unit-coverage.md).

### Preview

For a manual preview with Python 3, run the following in a separate terminal.

```sh
node offline.mjs
python3 -m http.server 8181 --bind 127.0.0.1 --directory site
```

Open [the local preview](http://127.0.0.1:8181/). Paste a synthetic Scouts HTML table and check that the timeline appears without another click. Select **Clear data** and check that the table disappears. After saving JavaScript changes in `site/`, run `node offline.mjs` again and refresh the browser. Press **Ctrl+C** in the server terminal to stop it.

**Address already in use** means another process has bound port 8181. If you already started this preview, reuse it. Otherwise leave the other process running and choose another port.

```sh
python3 -m http.server 8182 --bind 127.0.0.1 --directory site
```

Open [the alternate preview](http://127.0.0.1:8182/).

### Offline preview

Run `node offline.mjs` after source edits to regenerate `site/offline.html`. Open that file directly in a disconnected browser. On macOS you can run `open site/offline.html`. Changes made directly to the generated file will be overwritten. Clear the system clipboard separately.

## Project memory

Start with [agent instructions](AGENTS.md), [specs](specs/), [architecture](docs/architecture.md), [decisions](docs/decisions/) and [debt](docs/debt.md). Each increment lands by PR with its spec, tests and affected docs together. See [the development workflow](specs/003-development-workflow.md) for branch protection, read-only CI and PR review evidence, and [debt](docs/debt.md) for what is not enforced yet. Actions runs deterministic checks and publication. No hosted AI jobs.

See [public repository safeguards](docs/public-repository-safeguards.md) and [branch protection](docs/main-protection.md) for the live GitHub settings.

## Dependency updates

See [dependency updates and automerge](docs/dependency-automerge.md) for CI checks, eligibility and activation.

## Release setup

Disabled by default. The workflow flags are acknowledgements and cannot enforce billing settings.

Use the [GitHub Actions release runbook](docs/pages-release.md) for the approved per-PR Cloudflare Pages previews on a separate development project. No manual file upload or local deployment is needed. Leave `PAGES_DEV_ENABLED` unset until the first pilot is approved. Production is not enabled or configured by this workflow. `ACTIONS_SPEND_BLOCKED=true` enables verification, not billing protection.

### Formatting and pre-commit

Authors can run `make prepare-pr` to install the pinned tools, fix formatting and verify the prepared files before publishing. Run `npm run format:fix` to apply Prettier and shfmt to eligible tracked files and review the diff. Stage new authored files first. Run `npm run hooks:install` once per checkout to enable the repository hook; it preserves an existing custom hook setup. Dot runs the same fix command before committing.

Run `make hooks` once to enable the same staged checks as `npm run hooks:install`. Use `make format` for fixes, `make format-check` for read-only verification and `make format-report` to list the policy for each tracked path. These wrap `npm run format:fix`, `npm run format:check` and `npm run format:report`. The report describes coverage, not whether a file passes. Unclassified paths need a policy in `scripts/style.mjs` before committing.

The locked shfmt package handles shell scripts and the pre-commit hook. JavaScript fixtures use Prettier. Raw HTML fixtures stay byte-exact. The Makefile indentation check flags leading spaces without rewriting recipes. If Make cannot parse the file, use `npm run format:check` and correct the tabs manually.

The hook applies safe formatting fixes to fully staged authored worktree paths only. If it changes a file it stops the commit so you can review and re-stage the changed paths. It never stages your edits. Avoid concurrent saves while the formatter writes local fixes. Partially staged files need separating or stashing first. The required `npm test` independently checks formatting without writing, and still runs the slower build and browser checks. See [the formatting spec](specs/028-opinionated-source-formatting.md) for what stays byte-exact.

The hook is optional: PR and Actions checks work identically without it. If CI finds a formatting issue on an agent-authored PR, Dot fixes and commits it on that branch and rechecks the result. Actions reports the failing check rather than writing commits or passing against temporary autoformatted files.
