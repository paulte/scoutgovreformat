# GitHub Actions development deployments on Cloudflare Pages

Development previews use the separate `scoutgovernance-dev` Pages project. PR 13 is served at `https://pr13.scoutgovernance-dev.pages.dev/`. Each reviewed PR gets its own alias; previews do not replace the dev project root or publish to production. `scoutgovernance.pages.dev` is reserved for a later tagged-release workflow. Production is not configured or enabled.

## One-time setup after review

1. Authorize Cloudflare and provision a free [Direct Upload Pages project](https://developers.cloudflare.com/pages/get-started/direct-upload/) named `scoutgovernance-dev`, with production branch `main`. Keep the assigned `scoutgovernance-dev.pages.dev` hostname; a mismatched hostname fails closed. Do not connect Cloudflare Git integration or upload files manually.
2. In GitHub **Settings → Environments**, create `pages-dev`. Set its custom deployment branch policy to the single branch `main`, configure an authorized required reviewer, and disable administrator bypass. Do not enable the workflow where required review cannot be enforced. Add environment secrets `CLOUDFLARE_DEV_ACCOUNT_ID` and `CLOUDFLARE_DEV_API_TOKEN`. Create a [Pages Edit token](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/#generate-an-api-token) for the development account only. Pages Edit is account-scoped, not project-scoped; do not give the dev runner a token that can write production. Use a separate Cloudflare account for production so a leaked dev token cannot change it. Never put production credentials in this environment.
3. After explicitly approving a first pilot, set repository variable `PAGES_DEV_ENABLED=true` and open or update a small same-repository PR against current main. Leave the flag unset to stop new previews, and cancel any queued approvals if pausing. Use synthetic data only; these URLs are public unless separately restricted. No analytics or injected scripts.

## What runs before a preview is published

- The ordinary `verify` checks remain unchanged and credential-free. Only a same-repository PR on main, with the flag on, stages and tests its exact head. This PR-controlled job can upload a candidate to GitHub Actions but cannot publish.
- The separate [preview workflow](../.github/workflows/pages-dev.yml) runs trusted default-branch code. It checks that the source run attempt passed, the PR is open with the same verified head and current base, and no workflow file changed. It downloads by immutable artifact ID from that run, verifies the five allowlisted files against the manifest, runs browser tests in a credential-free job, then records the trusted manifest digest separately. Unknown, changed, forked or incomplete evidence stops publication.
- Review the PR and candidate in GitHub before approving `pages-dev`. The trusted jobs verify that the environment has required reviewers and the single allowed branch. The publish job rechecks the exact current PR and bytes, then deploys only the validated static folder with locked Wrangler. It never checks out the PR or runs its scripts with credentials. The site hostname and Direct Upload project are checked before publishing. Cloudflare receives only the four release files, never the GitHub manifest, tests, source modules or pasted records.
- A final credential-free job checks the real HTTPS bytes, response privacy headers and a synthetic paste. The run summary links the verified alias; a new head needs fresh verification and approval. Dev previews are not a required merge check today. Prove a pilot and implement an independently bound exact-head status before considering that policy. Forks still get normal verification, but never publish through this workflow.

## Finding a preview

Passing `verify` alone does not mean a preview is live. **Keep the PR open until its preview is verified.** If it merges first, the preview workflow will not publish it. When initial inspection can independently confirm the exact PR is closed, it reports a no-op and never asks for approval. A missing or ambiguous identity without confirmed closure is still a failure. Open **Actions → Publish reviewed PR preview**, find the run for the PR’s current commit, and review the `pages-dev` deployment request. After approval and the hosted checks, use the preview URL in that run’s summary. If a new commit lands on the PR, wait for its own preview before reviewing it. Use a synthetic report only.

The hosted check requests `/` and the exact staged asset routes directly. Redirects from those routes are rejected.

## Stable Dev after merging

The [stable Dev workflow](../.github/workflows/pages-stable-dev.yml) publishes to <https://scoutgovernance-dev.pages.dev/>. This is the root of the **development** project, not the future production hostname. Cloudflare refers to the root and `main` branch as that project's production deployment.

Eligible pushes to protected `main` pass Linux Verify and browser-test their exact candidate before the separate publisher can upload. With both stable flags configured, the publisher uses the main-only `pages-stable-dev` environment without deployment approval. A proven Markdown-only push keeps lightweight documentation checks but builds and publishes no candidate. Tags, manual dispatches, failed candidates and stale sources do not qualify.

Wait for **prove-stable-dev**, not just the upload. It compares the exact HTML and `scout-governance-release` marker on the ordinary root and a fresh cache-busted, no-store request, then checks other assets, privacy headers and a synthetic browser journey. A successful cache-busted request alone does not prove the ordinary root is current.

### Parallel merges and rollback

- Reviewed and automatic stable uploads share the `pages-stable-dev` concurrency group. The running publish job is not cancelled; GitHub can replace pending runs, so this is not a FIFO queue. PR previews are independent.
- Inspection and publication verify the exact source attempt, artifact and current main. The wrapper checks current main again immediately before Wrangler. The ref check and upload are not atomic: main can advance after the check and an already-started upload can finish. Hosted proof runs outside the upload lock, rechecks main, and can fail if superseded.
- If a Markdown-only push advances main before an eligible code push uploads, that older attempt can be refused as stale and the docs push intentionally does not publish. Dev can then stay behind until another eligible push or an explicit reconciliation, which is not implemented. Do not retry a stale source.
- To pause, unset `PAGES_STABLE_DEV_ENABLED` and cancel obsolete pending attempts without touching PR previews. For a code rollback, merge a reviewed revert; never bypass the checks with a manual upload.

### Opt stable Dev into automatic publishing

Leave `PAGES_STABLE_DEV_AUTO` unset until the one-time setup below is verified. When the owner explicitly chooses the automatic pilot, a manually approved deployment is not a prerequisite. The automatic workflow independently verifies the protected branch, exact CI run, artifact bytes and hosted output. PR previews will keep using the existing `pages-dev` required reviewer; do not remove or change that rule. Production remains out of scope.

1. Before merging the automatic pilot PR, configure a separate GitHub environment named `pages-stable-dev`. Use Selected branches and tags with exactly one rule of type **Branch** named `main`; do not add a reviewer, timer, or other protection rule beyond this branch policy. Keep strict `verify` and PR-only, deletion and force-push protection on main. Do not use this opt-in if those rules can be bypassed in normal operation.
2. Store `CLOUDFLARE_STABLE_DEV_API_TOKEN` and `CLOUDFLARE_STABLE_DEV_ACCOUNT_ID` as **environment secrets only** on `pages-stable-dev`. Use a separate Pages Edit credential scoped to the same isolated development account, never the production account. Do not store either value in repo-wide settings, the repo, chat or logs. The existing preview secrets are not a fallback. Each mode has a separate publishing step that names just its own two secrets. Do not compute secret names at runtime or pass the whole secrets context; GitHub can otherwise make unrelated secrets available to the runner.
3. Set the repository Actions variable `PAGES_STABLE_DEV_AUTO=true` only after the environment and credentials are in place. Keep `PAGES_STABLE_DEV_ENABLED=true`. Cancel obsolete stable publisher runs, including any that still wait for a reviewer under the old mode. Do not cancel or change the separate PR preview workflow. Then merge a reviewed non-Markdown-only pilot PR; confirm the exact source passes `verify` and `stable-dev-candidate`, `publish-main` starts without Review deployments, and `prove-stable-dev` shows the live URL, exact release ID and source run. Confirm the old PR preview approval rule and an existing preview alias are unchanged.
4. If the automatic pilot fails, unset `PAGES_STABLE_DEV_AUTO` to restore reviewed publishing for future runs. To pause all stable publishing, also unset `PAGES_STABLE_DEV_ENABLED`, and cancel pending attempts without touching previews. Roll back served files via a reviewed revert, not a manual upload.

### Evidence for the no-approval pilot

On 17 December 2026, the merge of [#95](https://github.com/paulte/scoutgovreformat/pull/95) at `17749e8` passed [source verification and candidate staging](https://github.com/paulte/scoutgovreformat/actions/runs/50058522833). The [stable publisher](https://github.com/paulte/scoutgovreformat/actions/runs/50059177595) used `pages-stable-dev` without deployment review. The [hosted proof](https://github.com/paulte/scoutgovreformat/actions/runs/50059177595/job/154328663801) checked the ordinary and cache-busted Dev root with marker `17749e85dc1f53f05277318282d629085607b693.50058522833.1`, matching the tested artifact. This proves automatic shared Dev only, not reviewed PR previews, reviewed stable fallback, production, or repeat/concurrent upload behavior.

For incident evidence, record the main commit, source run and attempt, publisher run, selected environment and hosted proof. An `inspect` summary or successful upload alone is not hosted proof.
