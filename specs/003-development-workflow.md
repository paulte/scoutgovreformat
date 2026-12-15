# 003 • Development and release checks

Accepted as a working agreement. Main branch protection was verified and D5 was closed with [live evidence](../docs/main-protection.md#verified-live). The open merge-enforcement gap is [D7](../docs/debt.md). Scope: development workflow only; no app behavior, hosting, privacy or cost changes.

- DEV-1 Every feature or fix starts from `main` on a branch and reaches `main` through a PR. Reject direct pushes, force pushes and deletion of `main`; require the test and lint checks before merge.
- DEV-2 Start with an agreed, numbered spec and observable acceptance criteria. Challenge requirements that cannot be delivered as a testable capability or conflict with privacy, cost or scope. Revise or split the spec before implementation.
- DEV-3 Deliver one useful increment per PR. Include the spec, tests mapped to acceptance IDs, implementation and affected docs together. Use synthetic examples and capture browser evidence for browser behavior. If there is no doc impact, explain why in the PR.
- DEV-4 CI checks deterministic formatting without write access and fails visibly on drift or malformed data. The contributor or Dot runs `npm run format:fix` locally for supported whitespace changes, reviews and commits the fix on the PR branch, and waits for required checks on that exact corrected commit. Fix unsupported lint or malformed data manually; no CI write-back.

- DEV-5 Review related specs and the debt log before editing. Close a debt item only when its closure test passes. Keep changes small, record evidence and remaining unknowns, and name a rollback for changes affecting deployment, data handling or user-visible behavior.
- DEV-6 Run verification with read-only permissions; no formatter job gets write access. Give deployment credentials only to the separate approved release job, if publishing is later enabled. Reuse the same deterministic checks locally and in Actions, including workflow syntax. Pin Actions to full commit SHAs and lock tooling with integrity data. Use one update proposer per ecosystem and automatically merge version updates only with relevant, current passing tests. Wait seven days for routine releases; security fixes skip the wait, not the tests. See [spec 005](005-dependency-automerge.md).

Proof of enforcement: use a throwaway same-repository PR with a deliberate formatting issue. Verify the workflow fails without changing the branch, then apply and review the local fix, push it to the PR branch, and verify the corrected SHA. An unfixable lint or test error must still block merging. Verify GitHub's effective rules on `main` before calling it protected. Keep personal records and credentials out of public source, and use only free standard-runner verification.

See [spec 015](015-verified-delivery.md) for the target release artifact, hosted privacy checks, reproducible setup and privileged-workflow tests. Its pending criteria do not relax these existing rules.
