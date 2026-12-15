# scoutgovernanceweb

Paste comma-separated text with a header, inspect and filter rows, select columns, optionally trim whitespace and download the result. Search includes hidden columns. Use only synthetic examples in issues and support.

## Local use

### Verify before merge

Use Node 26 (CI uses 26.14.0), Git, curl, tar and shasum on macOS or Linux x64/arm64. From the repository root, run the first two commands after cloning or changing test tooling. Then run the third for every change.

```sh
npm ci --ignore-scripts
npm run setup
npm test
```

Setup downloads verified actionlint and Playwright Chromium. On minimal Linux systems install browser libraries with `npx playwright install-deps chromium` if needed. The [required verify job](.github/workflows/release.yml) uses these same commands on every PR. Tests check dependencies, workflows, docs, offline build, syntax, Node behavior and the HTTP and disconnected browser flows. No server needs to be running. See [decision 0003](docs/decisions/0003-shared-verification.md).

### Preview

Run `node offline.mjs` to build site/offline.html. Open that file disconnected for sensitive data. Alternatively run `node offline.mjs` then `python3 -m http.server 8181 --bind 127.0.0.1 --directory site` and visit http://127.0.0.1:8181. Clear the system clipboard separately and protect downloaded files.

## Project memory

Start with [agent instructions](AGENTS.md), [specs](specs/), [architecture](docs/architecture.md), [decisions](docs/decisions/) and [debt](docs/debt.md). Each increment lands by PR with its spec, tests and affected docs together. See [the development workflow](specs/003-development-workflow.md) for branch protection and Actions autofix requirements, and [debt](docs/debt.md) for what is not enforced yet. Actions runs deterministic checks and publication. No hosted AI jobs.

See [public repository safeguards](docs/public-repository-safeguards.md) and [branch protection](docs/main-protection.md) for the live GitHub settings.

## Dependency updates

See [dependency updates and automerge](docs/dependency-automerge.md) for CI checks, eligibility and activation.

## Release setup

Disabled by default. The workflow flags are acknowledgements and cannot enforce billing settings.

1. Use only free [standard GitHub-hosted runners for public repositories](https://docs.github.com/en/actions/concepts/billing-and-usage). `ACTIONS_SPEND_BLOCKED=true` enables verification; it does not enforce billing. Keep `PAGES_ENABLED` unset until rollout is approved. The release workflow uses a standard Linux runner, does not upload artifacts and has no schedule. CodeQL has its own free standard-runner schedule.
2. Resolve D2 and D4. Create a [Cloudflare Pages Direct Upload project](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) on Free with production branch main. Use pages.dev and no Functions or analytics. Avoid enabling parallel Git integration. Check [free limits](https://developers.cloudflare.com/pages/platform/limits/).
3. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN as GitHub Actions secrets. Scope the Pages Edit token to the intended account. Set repository variables PAGES_PROJECT to the project name and PAGES_ENABLED=true. Never paste credentials into chat.
4. Run Verify and publish manually on main. Check privacy headers, offline download and synthetic examples at the resulting URL. Subsequent main pushes publish after checks. Disable PAGES_ENABLED to pause releases. Revert a bad release in Git and rerun checks.
