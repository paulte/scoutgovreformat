# 039 • Publish the latest verified main to stable Dev

Status: automatic shared Dev proved on a normal main push. Deployment races are not live-proved.

## Need and scope

Review changes in GitHub, then use a single shared Dev URL after merge: <https://scoutgovernance-dev.pages.dev/>. The source is the default GitHub branch, `main`. This updates only the dev Cloudflare project. Cloudflare calls that project's root deployment “Production”, but it is not the future Scout Governance production project or hostname. Tagged releases are out of scope.

Eligible verified pushes to `main` publish automatically to the sole GitHub Dev environment. Proven Markdown-only pushes intentionally do not deploy. Pull requests are verified and do not publish.

## Acceptance criteria

- STABLE-DEV-1: On a normal push to the canonical public repository's `main`, after required Linux verification (Chromium and WebKit) passes, stage and browser-test the exact merge commit without secrets. Only the successful source workflow and exact attempt's immutable artifact can be promoted. Failed, pending, skipped, private-repo, fork, PR, tag and dispatch sources cannot update stable Dev. The credential-free stable candidate has a 30-minute job ceiling to allow for slow browser dependency downloads on fresh runners. A timed-out candidate cannot be promoted.
- STABLE-DEV-2: Use the main-only automatic Dev path in STABLE-DEV-6. Bind source SHA, immutable artifact ID and independently recorded manifest digest. Recheck environment and branch policy, source, bytes and live main before launch. Serialize stable writes without cancelling an in-flight upload; reject an older queued or rerun commit if a newer main exists. GitHub may replace pending deployments with a newer candidate. Do not promise a historical deployment for superseded commits.
- STABLE-DEV-3: Publish only the tested five-file folder with pinned Wrangler, to the Direct Upload dev project with branch `main` and its exact expected hostname. A separate job without Cloudflare credentials must verify the hosted bytes, headers and synthetic clipboard behavior before reporting the stable URL as verified. A failed proof is not success.
- STABLE-DEV-4: Stable Dev is opt-in with `PAGES_STABLE_DEV_ENABLED=true`. PR previews and reviewed stable fallback are retired. Production, tags and actual membership data are untouched.

- STABLE-DEV-5: Stamp the stable candidate index before hashing with a public `commit.run.attempt` identifier derived from its verified main source. The offline file is not stamped. Both the ordinary root and a distinct no-store cache-busted request must return HTTP 200 directly from the exact expected dev URL with the expected single identifier and staged HTML bytes. Reject a wrong or missing identifier even if the rest of the app is unchanged. Keep the header, other asset and synthetic-browser checks.
- STABLE-DEV-6: Only `pages-stable-dev` and its two explicitly named development secrets can publish. Require an exact `main` branch policy, no review or wait rule, and effective PR-only, deletion, force-push and strict GitHub Actions `verify` rules on main. Reject policy drift, stale main, non-push or unsuccessful sources, and an artifact, source or attempt mismatch. Prove an eligible merge needs no approval and the hosted marker matches the artifact.

## Test evidence and rollback

The shared suite covers stale main, changed artifacts, missing protection and unsafe hostnames. See the [verified automatic deployment and race limits](../docs/pages-release.md#evidence-for-the-no-approval-pilot). Live proof of parallel publication and reconciliation remains separate. Pause publishing with the enable switch; roll back via a new reviewed revert.
