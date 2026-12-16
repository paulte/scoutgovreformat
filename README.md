# scoutgovernanceweb

## Import from Scouts

1. On **scouts.org.uk**, open the table you want and choose **Copy to Clipboard**.
2. Paste into **Paste your Scouts table**, and inspection starts automatically. The app checks for the real column headers and consistent rows before showing a preview.
3. Search the rows and choose which columns to show. Search includes hidden columns. This view does not export records.

Use **Try sample data** to practise with fictional rows. Use only synthetic examples in issues and support. For sensitive records, use the reviewed offline edition disconnected. See [clipboard import](specs/011-scouts-clipboard.md) and [Inspect validation](specs/012-inspect-pasted-data.md).

### Inspect people, roles and evidence

Once the paste is validated, open **Data structure**. Select a source row and choose **Show row**. The first data row is 1. This view includes original values from hidden columns and rows outside the preview filter. Keep it closed when sharing your screen.

Use **Next role for this person** to compare observations linked by membership number. Rows without a number stay unlinked. **Next row with issues** cycles through flagged rows. Compare conflicting evidence with its source before drawing conclusions. A blank value differs from a column the report never supplied. The inspector makes no eligibility decisions. See [spec 027](specs/027-model-inspector.md).

### Check the inspection steps

Choose **Enable debug** before pasting or using **Try sample data**. Pasting starts validation immediately, with Debug on or off. With Debug on, the screen log reports the paste size, sampled names and running totals, then how many rows were absorbed and how long that took. The bottom summary reports the full source. Unit and scoped-team counts describe what the source supplied, not compliance. Disable Debug before screen sharing. It writes no files or console output. Turning it off, clearing, navigating or replacing the paste erases earlier source details. See [spec 023](specs/023-inspection-debug.md).

Debug starts off. The panel keeps the latest 50 lines in this tab. **Disable debug** erases the log while keeping the preview. **Clear data** also removes the preview and switches debug off. See [the diagnostics decision](docs/decisions/0006-private-debug.md).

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

The [required verify job](.github/workflows/release.yml) runs the same command on every PR, with a companion check on a standard macOS runner. The command rejects runtime drift before installing from the lockfile. It then runs `npm run setup` and `npm test`, which check dependencies, workflows, docs, the offline build, syntax, Node behavior and both browser flows. See [decision 0003](docs/decisions/0003-shared-verification.md).

### Preview

For a manual preview with Python 3, run the following in a separate terminal.

```sh
node offline.mjs
python3 -m http.server 8181 --bind 127.0.0.1 --directory site
```

Open [the local preview](http://127.0.0.1:8181/). Select **Try sample data**, search for `Bristol` and check that two rows remain. Select **Clear data** and check that the table disappears. After saving JavaScript changes in `site/`, run `node offline.mjs` again and refresh the browser. Press **Ctrl+C** in the server terminal to stop it.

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

1. Use only free [standard GitHub-hosted runners for public repositories](https://docs.github.com/en/actions/concepts/billing-and-usage). `ACTIONS_SPEND_BLOCKED=true` enables verification; it does not enforce billing. Keep `PAGES_ENABLED` unset until rollout is approved. The release workflow uses a standard Linux runner, does not upload artifacts and has no schedule. CodeQL has its own free standard-runner schedule.
2. Resolve D2 and D4. Create a [Cloudflare Pages Direct Upload project](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) on Free with production branch main. Use pages.dev and no Functions or analytics. Avoid enabling parallel Git integration. Check [free limits](https://developers.cloudflare.com/pages/platform/limits/).
3. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN as GitHub Actions secrets. Scope the Pages Edit token to the intended account. Set repository variables PAGES_PROJECT to the project name and PAGES_ENABLED=true. Never paste credentials into chat.
4. Run Verify and publish manually on main. Check privacy headers, offline download and synthetic examples at the resulting URL. Subsequent main pushes publish after checks. Disable PAGES_ENABLED to pause releases. Revert a bad release in Git and rerun checks.

### Formatting and pre-commit

Run `npm run format:fix` to apply Prettier's formatting to eligible tracked files and review the diff. Stage new authored files first. Run `npm run hooks:install` once per checkout to enable the repository hook; it preserves an existing custom hook setup. Dot runs the same fix command before committing.

The hook applies safe formatting fixes to fully staged authored worktree paths only. If it changes a file it stops the commit so you can review and re-stage the changed paths. It never stages your edits. Avoid concurrent saves while the formatter writes local fixes. Partially staged files need separating or stashing first. The required `npm test` independently checks formatting without writing, and still runs the slower build and browser checks. See [the formatting spec](specs/028-opinionated-source-formatting.md) for what stays byte-exact.

The hook is optional: PR and Actions checks work identically without it. If CI finds a formatting issue on an agent-authored PR, Dot fixes and commits it on that branch and rechecks the result. Actions reports the failing check rather than writing commits or passing against temporary autoformatted files.
