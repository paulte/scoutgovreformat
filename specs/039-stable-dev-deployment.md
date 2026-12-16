# 039 • Publish the latest verified main to stable Dev

Status: workflow and offline guard tests implemented; live proof pending.

## Need and scope

Review changes at the existing per-PR Pages alias, then use a single stable URL after merge: <https://scoutgovernance-dev.pages.dev/>. The source is the default GitHub branch, `main`. This updates only the dev Cloudflare project. Cloudflare calls that project's root deployment “Production”, but it is not the future Scout Governance production project or hostname. Tagged releases are out of scope.

Existing [verified delivery](015-verified-delivery.md) requires a trusted environment reviewer. Every enabled, successfully verified merge into `main` can trigger a stable Dev deployment request automatically; it cannot publish until the existing `pages-dev` reviewer approves. There is no new token, app, environment, merge check, preview policy or production permission.

## Acceptance criteria

- STABLE-DEV-1: On a normal push to the canonical public repository's `main`, after required Linux verification (Chromium and WebKit) passes, stage and browser-test the exact merge commit without secrets. Only the successful source workflow and exact attempt's immutable artifact can be promoted. Failed, pending, skipped, private-repo, fork, PR, tag and dispatch sources cannot update stable Dev. The credential-free stable candidate has a 30-minute job ceiling to allow for slow browser dependency downloads on fresh runners. A timed-out candidate cannot be promoted.
- STABLE-DEV-2: Retain the existing main-only reviewer gate. Bind source SHA, immutable artifact ID and independently recorded manifest digest. Recheck approval configuration, source, bytes and live main before launch. Serialize stable writes without cancelling an in-flight upload; reject an older queued or rerun commit if a newer main exists. GitHub may replace pending deployments with a newer candidate. Do not promise a historical deployment for superseded commits.
- STABLE-DEV-3: Publish only the tested five-file folder with pinned Wrangler, to the Direct Upload dev project with branch `main` and its exact expected hostname. A separate job without Cloudflare credentials must verify the hosted bytes, headers and synthetic clipboard behavior before reporting the stable URL as verified. A failed proof is not success.
- STABLE-DEV-4: Existing PR previews keep their own alias, independent enable flag and protections. Stable Dev is opt-in with `PAGES_STABLE_DEV_ENABLED=true`. Production, tags and any real membership data are untouched.

- STABLE-DEV-5: Stamp the stable candidate index before hashing with a public `commit.run.attempt` identifier derived from its verified main source. PR previews and the offline file are not stamped. Both the ordinary root and a distinct no-store cache-busted request must return HTTP 200 directly from the exact expected dev URL with the expected single identifier and staged HTML bytes. Reject a wrong or missing identifier even if the rest of the app is unchanged. Keep the header, other asset and synthetic-browser checks.

## Test evidence and rollback

The shared suite mocks GitHub states, stale main, changed artifacts, missing protection and unsafe hostnames, and protects workflow permission and trigger boundaries. After merge, the live pilot must approve a selected main deployment, verify the root URL and release identifier from that exact run, check that an existing PR alias is unchanged, and prove a superseded attempt stops before upload. See [the runbook](../docs/pages-release.md#stable-dev-after-merging). If paused, unset the stable flag and cancel queued runs without touching preview settings. If a release is bad, revert via a new reviewed commit and publish its verified artifact as usual.
