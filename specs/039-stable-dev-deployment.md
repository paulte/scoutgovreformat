# 039 • Publish the latest verified main to stable Dev

Status: automatic shared Dev proved on a normal main push. Deployment races are not live-proved.

## Need and scope

Review changes in GitHub, then use a single shared Dev URL after merge: <https://scoutgovernance-dev.pages.dev/>. The source is the default GitHub branch, `main`. This updates only the dev Cloudflare project. Cloudflare calls that project's root deployment “Production”, but it is not the future Scout Governance production project or hostname. Tagged releases are out of scope.

Eligible verified pushes to `main` publish automatically to the sole GitHub Dev environment. Proven Markdown-only pushes intentionally do not deploy. Pull requests are verified and do not publish.

## Acceptance criteria

- STABLE-DEV-1: On a normal push to the canonical public repository's `main`, after required Linux verification (Chromium and WebKit) passes, stage and browser-test the exact merge commit without secrets. Only the successful source workflow and exact attempt's immutable artifact can be promoted. Failed, pending, skipped, private-repo, fork, PR, tag and dispatch sources cannot update stable Dev. The credential-free stable candidate has a 30-minute job ceiling to allow for slow browser dependency downloads on fresh runners. A timed-out candidate cannot be promoted.
- STABLE-DEV-2: Use the main-only automatic Dev path in STABLE-DEV-6. Bind source SHA, immutable artifact ID and independently recorded manifest digest. Recheck environment and branch policy, source, bytes and live main before launch. Serialize stable writes without cancelling an in-flight upload; reject an older queued or rerun commit unless every intervening main change is proven ordinary Markdown. GitHub may replace pending deployments with a newer candidate. Do not promise a historical deployment for superseded commits.
- STABLE-DEV-3: Publish only the tested four-file folder with pinned Wrangler, to the Direct Upload dev project with branch `main` and its exact expected hostname. A separate job without Cloudflare credentials must verify the hosted bytes, headers and synthetic clipboard behavior before reporting the stable URL as verified. A failed proof is not success.
- STABLE-DEV-4: Stable Dev is opt-in with `PAGES_STABLE_DEV_ENABLED=true`. PR previews and reviewed stable fallback are retired. Production, tags and actual membership data are untouched.

- STABLE-DEV-5: Stamp the stable candidate index before hashing with a public `commit.run.attempt` identifier derived from its verified main source. Both the ordinary root and a distinct no-store cache-busted request must return HTTP 200 directly from the exact expected dev URL with the expected single identifier and staged HTML bytes. Reject a wrong or missing identifier even if the rest of the app is unchanged. Keep the header, other asset and synthetic-browser checks.
- STABLE-DEV-6: Only `pages-stable-dev` and its two explicitly named development secrets can publish. Require an exact `main` branch policy, no review or wait rule, and effective PR-only, deletion, force-push and strict GitHub Actions `verify` rules on main. Reject policy drift, stale main, non-push or unsuccessful sources, and an artifact, source or attempt mismatch. Prove an eligible merge needs no approval and the hosted marker matches the artifact.

## D4: continue verified app work across documentation merges

An already-verified app push can continue across up to eight consecutive first-parent Markdown-only transitions. The publishing workflow checks the original event source SHA and attempt, current protected main and the workflow's own trusted revision. Missing history or any mixed edge blocks the upload. The live cross-service timing proof remains outstanding.

1. Keep the workflow trigger on an already verified app push. A Markdown-only push must not create, queue, or promote an app artifact. Bind the immutable artifact to the original source commit, run, attempt and manifest, not to the new documentation commit. Never rebuild for this exception.
2. Under the existing upload lock, prove every first-parent transition from that source to current protected `main` is Markdown-only using the existing full local Git classifier. Check a bounded chain and fail closed for incomplete ancestry, unknown results, mixed changes, or an intervening app change even if a later revert leaves identical net bytes. Fetch or inspect Git objects without executing any code from them. Recheck at upload with the existing trusted environment, branch policies and artifact checks.
3. Keep proof bound to the original app SHA and artifact. Once the exact candidate is present at the canonical Dev URL, an identical retry should verify rather than write again. Keep the upload serialization and refuse older run attempts that could replace a newer verified deployment. Verify ordinary and cache-busted reads after a write as today.
4. Before shipping, exercise app A then docs B, two consecutive docs merges, mixed C, app then revert, incomplete history, repeat, and competing app publishers. Test the window between the final main check and upload as well; GitHub and Cloudflare do not provide an atomic cross-service compare-and-publish. The upload lock still orders publishers. Do not claim a strict no-stale guarantee across the final cross-service window.
5. Give each main push its own verification concurrency group by commit SHA, so a docs merge cannot cancel an older app candidate before its artifact exists. Keep cancel-on-update and ref grouping for PRs. Multiple main app pushes may complete verification; the publisher still rejects an older app source. Failures, timeouts and explicitly cancelled runs cannot be recovered by continuing a nonexistent artifact. Do not repurpose the docs workflow to build and publish.

## Test evidence and rollback

The shared suite covers stale main, source event attempt change, changed artifacts, missing protection and unsafe hostnames. An already-hosted exact release skips upload, then still runs hosted proof. Deployment requires the existing shared Dev site to serve a valid release marker; bootstrap without a marker is a separate recovery task. See the [verified automatic deployment and race limits](../docs/pages-release.md#evidence-for-the-no-approval-pilot). Live proof of parallel publication and reconciliation remains separate. Pause publishing with the enable switch; roll back via a new reviewed revert.

### Recovery when the shared Dev site is behind

Local tests cover the uploader's last check using a stub: a newer app head visible at the check stops the upload, an exact replay does not write, and a head change after the successful read can still race with the upload. This is not a live concurrency proof. The later hosted proof can also fail if the source has since been superseded.

Start with the current protected `main`, the source run/attempt and the hosted release marker. If ordinary and cache-busted proof already identify the same verified candidate, do not upload again. If a newer eligible app push is still building, let it finish and verify its exact marker; do not retry the older upload. If no eligible candidate can finish, resolve the failed or superseded release through a normal reviewed app fix or revert on `main`, then verify the new exact release. Do not use a docs-only push, manual Cloudflare upload or stale candidate to catch up.
