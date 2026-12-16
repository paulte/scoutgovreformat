# PR preview review queue lifecycle

1. Each eligible pull request uses the existing protected review environment.
   Queue maintenance never approves a deployment, changes its gates, or touches
   a stable development or production workflow.
2. A protected review request for a verified candidate is obsolete when its
   pull request closes, the verified head or base is superseded, or 48 hours pass
   from creation of the preview workflow run. No expiry is inferred if GitHub
   does not provide a valid creation time.
3. Only the canonical repository's exact waiting preview workflow may be
   cancelled. Prove the source run, repository, PR, and exact attempt artifact;
   for open PRs, also require the authoritative run association. Unknown,
   incomplete or mismatched identities never authorize a cancellation. Check
   that the run remains waiting before ordinary cancellation.
4. A trusted main-branch workflow sweeps on pushes to main and daily. Its
   manual entry point is read-only by default. The job needs no Cloudflare
   credential and never checks out PR source. Legacy unidentified runs require
   a manual review. See the [runbook](../docs/pages-preview-queue.md).

## A PR closes before a preview can be staged

**PREVIEW-5:** Initial inspection may end successfully without generating any artifact output if the exact verified PR is already closed. GitHub sometimes removes the association from a completed verification run. Only for a no-op, use one immutable, unexpired exact-attempt artifact to find the PR and independently confirm it is closed, same-repository and at the verified head, targeting main. Do not recover publication authority from the artifact name. A no-op runs no artifact download, credentialed job, approval request or hosted smoke. Open, ambiguous, stale or unproven sources still fail closed as before; post-approval rechecks must reject closed PRs. Stable Dev is a separate workflow.
