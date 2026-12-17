# Shared Dev deployment

The [shared Dev site](https://scoutgovernance-dev.pages.dev/) follows the latest eligible, verified push to `main`. Pull requests run verification but do not create Cloudflare deployments. Tagged production releases are separate and are not enabled here.

## Setup

1. Use the Direct Upload project `scoutgovernance-dev` with production branch `main` in the development Cloudflare account. In Cloudflare terminology, the project's production branch serves the shared Dev URL; it is not the application's production site.
2. Restrict the GitHub environment `pages-stable-dev` to the exact branch `main`, with no required reviewer or wait timer. Keep the effective main rules for PRs, deletion, force-push protection and strict GitHub Actions `verify`. Store only `CLOUDFLARE_STABLE_DEV_ACCOUNT_ID` and `CLOUDFLARE_STABLE_DEV_API_TOKEN` in that environment. Use a [Pages Edit token](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/#generate-an-api-token) for the isolated Dev account, never an account that can publish production.
3. Keep `PAGES_STABLE_DEV_ENABLED=true` while publishing is wanted. No deployment approval is needed. Use synthetic records only when testing this public site.

## Verify a deployment

- Merge an eligible change via the ordinary PR gate. A proven Markdown-only change runs documentation checks and does not trigger a deployment.
- In **Actions → Verify and publish**, check the exact main push passed `verify` and `stable-dev-candidate`. The candidate stages immutable files and runs the browser tests without credentials.
- In **Actions → Publish stable Dev**, confirm `publish-main` runs without approval and `prove-stable-dev` reports the shared URL, exact `commit.run.attempt` identifier and source run. The proof checks ordinary and cache-busted HTTPS responses, exact bytes, privacy headers and a synthetic clipboard journey.
- Uploads share one concurrency group. A running upload is not cancelled; GitHub can replace pending runs, so this is not a FIFO queue. The workflow rechecks main immediately before uploading and rejects a stale revision. To pause, unset `PAGES_STABLE_DEV_ENABLED` and cancel obsolete attempts. To roll back code, merge a reviewed revert. Do not upload manually.

## Retire the old PR publisher

After the workflow removal is on main and a fresh eligible merge passes the shared Dev proof, inspect and cancel outstanding runs from the retired reviewed PR publisher, its queue workflow, or the old reviewed stable fallback. Check that no other workflow or external consumer still uses the old bindings before removing `pages-dev`, its secrets, or obsolete repository variables `PAGES_DEV_ENABLED` and `PAGES_STABLE_DEV_AUTO`. Revoke the old Dev token only after confirming it is distinct from the retained token and unused elsewhere. Do not delete the shared Cloudflare project: it owns both the current Dev root and the old preview aliases.

Previously published PR URLs can still serve old deployments; stopping the workflow does not unpublish them. If removing them in Cloudflare, inventory aliases and deployments first and exclude the shared root and main deployments. Old PR comments remain historical links, not verification for current commits.

## Evidence for the no-approval pilot

On 17 December 2026, the merge of [#95](https://github.com/paulte/scoutgovreformat/pull/95) at `17749e8` passed [source verification and candidate staging](https://github.com/paulte/scoutgovreformat/actions/runs/50058522833). The [stable publisher](https://github.com/paulte/scoutgovreformat/actions/runs/50059177595) used `pages-stable-dev` without deployment review. The [hosted proof](https://github.com/paulte/scoutgovreformat/actions/runs/50059177595/job/154328663801) checked the ordinary and cache-busted Dev root with marker `17749e85dc1f53f05277318282d629085607b693.50058522833.1`, matching the tested artifact. This proves automatic shared Dev only, not production or repeat/concurrent upload behavior.

For incident evidence, record the main commit, source run and attempt, publisher run, selected environment and hosted proof. An `inspect` summary or successful upload alone is not hosted proof.
