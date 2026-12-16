# Maintain the pull request preview review queue

An eligible pull request still gets its own Cloudflare preview and a required
GitHub Environment approval. A passing build is not approval. This queue is
separate from stable development and production deployments.

## Approval lifetime

The maintainer runs on pushes to main and once daily as a backstop. A scheduled
run may be delayed by GitHub. It ignores approvals younger than 48 hours when
the associated pull request is still current. It cancels a waiting preview when
the PR is closed, the verified head or base is superseded, or the request has
waited 48 hours from preview run creation. GitHub's runner timeout does not
apply while a deployment is waiting for approval.

Use **Actions → Maintain PR preview review queue → Run workflow** on main to
report proven obsolete runs without cancelling them. Choose
`cancel_obsolete` only to apply the reported policy. The report is in the
job log. The maintainer never approves a deployment and has no Cloudflare
credentials. The unchanged publisher revalidates the candidate after approval.

Older runs without the numeric source identity cannot be cleaned automatically.
Inspect the source run and candidate artifact in the **inspect** job log.
Manually cancel a waiting old run only when its PR is closed or the verification
it represents is no longer current. Do not approve a stale request to clear it.

For a live smoke test after merging, create a disposable eligible PR with
synthetic changes. Let its publisher wait for review, confirm the dry run
does not mark it obsolete, then close it and check that a new dry run lists
the waiting publisher for that PR. Run apply to cancel it without deploying.
