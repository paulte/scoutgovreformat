# scoutgovernanceweb

[![Main verification](https://github.com/paulte/scoutgovreformat/actions/workflows/release.yml/badge.svg?branch=main&event=push)](https://github.com/paulte/scoutgovreformat/actions/workflows/release.yml?query=branch%3Amain+event%3Apush)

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
8. Select a column heading to sort and select it again to reverse the direction. Type into the **Filter…** box below any heading; filters combine and fields in use are highlighted. **Requirement** names what is governed, and **Source column** shows the pasted heading used for the initial check or renewal date. Use **Clear filters** to show all entries without changing the sort. If the timeline is wider than your screen, Tab to its scroll area and use the arrow keys. Check **Needs review** for missing or conflicting evidence before acting. Nothing is exported or saved. The [report provenance](specs/036-report-provenance.md) shows the calculation date, ruleset fingerprint and report counts; expand the last **Basis** column to see how a due date was derived. **Due Window** sorts by urgency. **How far away** shows the date in DD/MM/YYYY above the relative time; the table opens with the oldest due date first.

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

Setup downloads verified actionlint and Playwright Chromium. On minimal Linux systems install browser libraries with `npx playwright install-deps chromium` if needed.

After each change, save your files and run the full suite.

```sh
npm test
```

The suite starts its own temporary server on a free port. You can leave a manual preview running. A successful run exits with code 0 and ends with both browser checks.

```text
VERIFY-3 passed local HTTP
VERIFY-3 passed disconnected HTML
```

Two jobs in [Verify and publish](.github/workflows/release.yml) run the same clean verification command on PRs:

- **`verify` (Linux):** Required to merge. Tests the shared suite, including the staged app in Chromium over local HTTP and as disconnected HTML.
- **`verify-macos` (macOS):** Companion check, not a merge requirement or publish job. Runs the shared suite on a second operating system and adds the disconnected clipboard journey in Playwright WebKit. This catches macOS setup differences and issues specific to a second browser engine; it does not test Safari itself.

The command rejects runtime drift before installing from the lockfile. It then runs `npm run setup` and `npm test`, which check dependencies, workflows, docs, the offline build, syntax, Node behavior and both browser flows. See [decision 0003](docs/decisions/0003-shared-verification.md).

### Unit coverage

Run `npm run test:coverage` for the unit tests and their coverage table. The same gate runs once as part of `npm test`. It requires 95% lines, 90% branches and 95% functions across the parser, input limits, model, date handling and governance rules. This does not measure browser, end-to-end or whole-repository coverage. The README badge shows the latest push workflow on `main`, not a coverage percentage or deployment status; use the verification log for exact coverage and missed lines. See [spec 038](specs/038-core-unit-coverage.md).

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

1. Use only free [standard GitHub-hosted runners for public repositories](https://docs.github.com/en/actions/concepts/billing-and-usage). `ACTIONS_SPEND_BLOCKED=true` enables verification; it does not enforce billing. Keep `PAGES_ENABLED` unset until rollout is approved. Verification uses standard Linux and macOS runners; the conditional publication step is Linux-only. The workflow does not upload artifacts and has no schedule. CodeQL has its own free standard-runner schedule.
2. Resolve D2 and D4. Wrangler is already pinned in the [deployment-only package](tools/pages-publish/package.json). The paused publish path installs its committed lock with lifecycle scripts disabled; do not use a floating npx invocation. Create a [Cloudflare Pages Direct Upload project](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) on Free with production branch main. Use pages.dev and no Functions or analytics. Avoid enabling parallel Git integration. Check [free limits](https://developers.cloudflare.com/pages/platform/limits/).
3. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN as GitHub Actions secrets. Scope the Pages Edit token to the intended account. Set repository variables PAGES_PROJECT to the project name and PAGES_ENABLED=true. Never paste credentials into chat.
4. Run Verify and publish manually on main. Check privacy headers, offline download and synthetic examples at the resulting URL. Subsequent main pushes publish after checks. Disable PAGES_ENABLED to pause releases. Revert a bad release in Git and rerun checks.

### Formatting and pre-commit

Run `npm run format:fix` to apply Prettier's formatting to eligible tracked files and review the diff. Stage new authored files first. Run `npm run hooks:install` once per checkout to enable the repository hook; it preserves an existing custom hook setup. Dot runs the same fix command before committing.

The hook applies safe formatting fixes to fully staged authored worktree paths only. If it changes a file it stops the commit so you can review and re-stage the changed paths. It never stages your edits. Avoid concurrent saves while the formatter writes local fixes. Partially staged files need separating or stashing first. The required `npm test` independently checks formatting without writing, and still runs the slower build and browser checks. See [the formatting spec](specs/028-opinionated-source-formatting.md) for what stays byte-exact.

The hook is optional: PR and Actions checks work identically without it. If CI finds a formatting issue on an agent-authored PR, Dot fixes and commits it on that branch and rechecks the result. Actions reports the failing check rather than writing commits or passing against temporary autoformatted files.
