# 039 • Publish the latest verified main to stable Dev

Status: automatic shared Dev proved on a normal main push. Reviewed fallback and deployment races are not live-proved.

## Need and scope

Review changes at the existing per-PR Pages alias, then use a single stable URL after merge: <https://scoutgovernance-dev.pages.dev/>. The source is the default GitHub branch, `main`. This updates only the dev Cloudflare project. Cloudflare calls that project's root deployment “Production”, but it is not the future Scout Governance production project or hostname. Tagged releases are out of scope.

Eligible verified pushes to `main` publish automatically when the isolated automatic environment and both flags are configured. Proven Markdown-only pushes intentionally create no deployment. Without the automatic flag, stable publication uses the reviewed mode; per-PR preview approval remains independent.

## Acceptance criteria

- STABLE-DEV-1: On a normal push to the canonical public repository's `main`, after required Linux verification (Chromium and WebKit) passes, stage and browser-test the exact merge commit without secrets. Only the successful source workflow and exact attempt's immutable artifact can be promoted. Failed, pending, skipped, private-repo, fork, PR, tag and dispatch sources cannot update stable Dev. The credential-free stable candidate has a 30-minute job ceiling to allow for slow browser dependency downloads on fresh runners. A timed-out candidate cannot be promoted.
- STABLE-DEV-2: Use the existing main-only reviewer gate by default; use the separately reviewed automatic stable Dev path only after the explicit opt-in in STABLE-DEV-6. Bind source SHA, immutable artifact ID and independently recorded manifest digest. Recheck approval configuration, source, bytes and live main before launch. Serialize stable writes without cancelling an in-flight upload; reject an older queued or rerun commit if a newer main exists. GitHub may replace pending deployments with a newer candidate. Do not promise a historical deployment for superseded commits.
- STABLE-DEV-3: Publish only the tested five-file folder with pinned Wrangler, to the Direct Upload dev project with branch `main` and its exact expected hostname. A separate job without Cloudflare credentials must verify the hosted bytes, headers and synthetic clipboard behavior before reporting the stable URL as verified. A failed proof is not success.
- STABLE-DEV-4: Existing PR previews keep their own alias, independent enable flag and protections. Stable Dev is opt-in with `PAGES_STABLE_DEV_ENABLED=true`. Production, tags and any real membership data are untouched.

- STABLE-DEV-5: Stamp the stable candidate index before hashing with a public `commit.run.attempt` identifier derived from its verified main source. PR previews and the offline file are not stamped. Both the ordinary root and a distinct no-store cache-busted request must return HTTP 200 directly from the exact expected dev URL with the expected single identifier and staged HTML bytes. Reject a wrong or missing identifier even if the rest of the app is unchanged. Keep the header, other asset and synthetic-browser checks.
- STABLE-DEV-6: The administrator can opt stable Dev into automatic publication with `PAGES_STABLE_DEV_AUTO=true` and a separate `pages-stable-dev` environment. Only that environment's development-only secrets are eligible in automatic mode. Each publishing step binds its own explicitly named secrets, without dynamic lookup or fallback. Require an exact main branch policy, no review or wait rule on that environment, and effective PR-only, deletion, force-push and strict GitHub Actions verify rules for main. Reject missing or altered policy, stale main, non-push or unsuccessful sources, and an environment, artifact, source or attempt mismatch before publishing. The flag defaults off, preview approval remains unchanged, and tagged production stays out of scope. Prove no approval is requested on a current normal main push and the existing PR preview gate still requires it.

## Test evidence and rollback

The shared suite covers stale main, changed artifacts, missing protection and unsafe hostnames. See the [verified automatic deployment and race limits](../docs/pages-release.md#stable-dev-after-merging). Live proof of reviewed fallback, parallel publication and reconciliation remains separate. Pause stable publishing without changing preview settings; roll back via a new reviewed revert.
