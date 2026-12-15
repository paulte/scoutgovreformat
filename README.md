# scoutgovernanceweb

Paste comma-separated text with a header, inspect and filter rows, select columns, optionally trim whitespace and download the result. Search includes hidden columns. Use only synthetic examples in issues and support.

## Local use

Run `node --test` with Node 24+ to test and build site/offline.html. Open that file disconnected for sensitive data. Alternatively run `node offline.mjs` then `python3 -m http.server 8181 --bind 127.0.0.1 --directory site` and visit http://127.0.0.1:8181. Clear the system clipboard separately and protect downloaded files.

## Project memory

Start with [agent instructions](AGENTS.md), [specs](specs/), [architecture](docs/architecture.md), [decisions](docs/decisions/) and [debt](docs/debt.md). Each increment lands by PR with its spec, tests and affected docs together. See [the development workflow](specs/003-development-workflow.md) for branch protection and Actions autofix requirements, and [debt](docs/debt.md) for what is not enforced yet. Actions runs deterministic checks and publication. No hosted AI jobs.

## Dependency updates

See [dependency updates and automerge](docs/dependency-automerge.md) for CI checks, eligibility and activation.

## Release setup

Disabled by default. The workflow flags are acknowledgements and cannot enforce billing settings.

1. Verify [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) has paid usage blocked for this private repo. Keep it blocked. Set repository variable ACTIONS_SPEND_BLOCKED=true only then. PRs and main pushes use a standard Linux runner. No artifact uploads or scheduled jobs. Stop when included usage runs out.
2. Resolve D2 and D4. Create a [Cloudflare Pages Direct Upload project](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) on Free with production branch main. Use pages.dev and no Functions or analytics. Avoid enabling parallel Git integration. Check [free limits](https://developers.cloudflare.com/pages/platform/limits/).
3. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN as GitHub Actions secrets. Scope the Pages Edit token to the intended account. Set repository variables PAGES_PROJECT to the project name and PAGES_ENABLED=true. Never paste credentials into chat.
4. Run Verify and publish manually on main. Check privacy headers, offline download and synthetic examples at the resulting URL. Subsequent main pushes publish after checks. Disable PAGES_ENABLED to pause releases. Revert a bad release in Git and rerun checks.
