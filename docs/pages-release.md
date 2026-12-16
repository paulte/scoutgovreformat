# GitHub Actions previews on Cloudflare Pages

Development previews use the separate `scoutgovernance-dev` Pages project. PR 13 is served at `https://pr13.scoutgovernance-dev.pages.dev/`. Each reviewed PR gets its own alias; previews do not replace the dev project root or publish to production. `scoutgovernance.pages.dev` is reserved for a later tagged-release workflow. This PR removes the previous dormant production step; it does not configure or enable production.

## One-time setup after review

1. Authorize Cloudflare and provision a free [Direct Upload Pages project](https://developers.cloudflare.com/pages/get-started/direct-upload/) named `scoutgovernance-dev`, with production branch `main`. Keep the assigned `scoutgovernance-dev.pages.dev` hostname; a mismatched hostname fails closed. Do not connect Cloudflare Git integration or upload files manually.
2. In GitHub **Settings → Environments**, create `pages-dev`. Set its custom deployment branch policy to the single branch `main`, configure an authorized required reviewer, and disable administrator bypass. Do not enable the workflow where required review cannot be enforced. Add environment secrets `CLOUDFLARE_DEV_ACCOUNT_ID` and `CLOUDFLARE_DEV_API_TOKEN`. Create a [Pages Edit token](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/#generate-an-api-token) for the development account only. Pages Edit is account-scoped, not project-scoped; do not give the dev runner a token that can write production. Use a separate Cloudflare account for production so a leaked dev token cannot change it. Never put production credentials in this environment.
3. After explicitly approving a first pilot, set repository variable `PAGES_DEV_ENABLED=true` and open or update a small same-repository PR against current main. Leave the flag unset to stop new previews, and cancel any queued approvals if pausing. Use synthetic data only; these URLs are public unless separately restricted. No analytics or injected scripts.

## What runs before a preview is published

- The ordinary `verify` checks remain unchanged and credential-free. Only a same-repository PR on main, with the flag on, stages and tests its exact head. This PR-controlled job can upload a candidate to GitHub Actions but cannot publish.
- The separate [preview workflow](../.github/workflows/pages-dev.yml) runs trusted default-branch code. It checks that the source run attempt passed, the PR is open with the same verified head and current base, and no workflow file changed. It downloads by immutable artifact ID from that run, verifies the five allowlisted files against the manifest, runs browser tests in a credential-free job, then records the trusted manifest digest separately. Unknown, changed, forked or incomplete evidence stops publication.
- Review the PR and candidate in GitHub before approving `pages-dev`. The trusted jobs verify that the environment has required reviewers and the single allowed branch. The publish job rechecks the exact current PR and bytes, then deploys only the validated static folder with locked Wrangler. It never checks out the PR or runs its scripts with credentials. The site hostname and Direct Upload project are checked before publishing. Cloudflare receives only the five release files, never the GitHub manifest, tests, source modules or pasted records.
- A final credential-free job checks the real HTTPS bytes, response privacy headers and a synthetic paste. The run summary links the verified alias; a new head needs fresh verification and approval. Dev previews are not a required merge check today. Prove a pilot and implement an independently bound exact-head status before considering that policy. Forks still get normal verification, but never publish through this workflow.

## Finding a preview

Passing `verify` alone does not mean a preview is live. **Keep the PR open until its preview is verified.** If it merges first, the preview workflow will not publish it. Open **Actions → Publish reviewed PR preview**, find the run for the PR’s current commit, and review the `pages-dev` deployment request. After approval and the hosted checks, use the preview URL in that run’s summary. If a new commit lands on the PR, wait for its own preview before reviewing it. Use a synthetic report only.

The hosted check reads `/` and `/offline` directly because [Cloudflare Pages serves HTML at extensionless routes](https://developers.cloudflare.com/pages/configuration/serving-pages/#route-matching). Redirects from those routes are still rejected. The staged offline file is still named `offline.html`.

Related: [verified delivery](../specs/015-verified-delivery.md), [artifact format](../specs/016-reproducible-release.md) and [debt](debt.md).
