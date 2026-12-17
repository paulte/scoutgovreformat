# 003 • Development and release checks

Accepted as a working agreement. Main branch protection was verified and D5 was closed with [live evidence](../docs/main-protection.md#verified-live). The open merge-enforcement gap is [D7](../docs/debt.md). Scope: development workflow only; no app behavior, hosting, privacy or cost changes.

- DEV-1 Every feature or fix starts from `main` on a branch and reaches `main` through a PR. Reject direct pushes, force pushes and deletion of `main`; require the test and lint checks before merge.
- DEV-2 Start with an agreed, numbered spec and observable acceptance criteria. Challenge requirements that cannot be delivered as a testable capability or conflict with privacy, cost or scope. Revise or split the spec before implementation.
- DEV-3 Deliver one useful increment per PR. Include the spec, tests mapped to acceptance IDs, implementation and affected docs together. Use synthetic examples and capture browser evidence for browser behavior. If there is no doc impact, explain why in the PR.
- DEV-4 CI checks deterministic formatting without write access and fails visibly on drift or malformed data. The contributor or Dot runs `npm run format:fix` locally for supported whitespace changes, reviews and commits the fix on the PR branch, and waits for required checks on that exact corrected commit. Fix unsupported lint or malformed data manually. Required CI never writes. The separate [repair pilot](031-safe-pr-repair.md) is the sole write-back exception and serves only a disposable PR. Repair must not change the verification or merge path for bot-owned branches.

- DEV-5 Review related specs and the debt log before editing. Close a debt item only when its closure test passes. Keep changes small, record evidence and remaining unknowns, and name a rollback for changes affecting deployment, data handling or user-visible behavior.
- DEV-6 Run checks with read-only permissions by default. Give write access only to the separately gated formatter and give deployment credentials only to the release step. Reuse the same deterministic checks locally and in Actions, including workflow syntax. Pin Actions to full commit SHAs and lock tooling with integrity data. Use one update proposer per ecosystem and automatically merge version updates only with relevant, current passing tests. Wait seven days for routine releases; security fixes skip the wait, not the tests. See [spec 005](005-dependency-automerge.md).
- DEV-7 An agent-authored PR title follows Conventional Commits, with a lowercase type, optional scope and a description of the change. For example, `fix(parser): preserve role conflicts` identifies a fix and its scope. If squash merging, retain the conventional subject; interim commits and review comments are exempt. Record affected debt IDs and their disposition in the PR body. Verify the PR title and, when applicable, the squash subject by inspection; this rule does not configure merge methods or add a CI gate.

- DEV-8 The agent owning a PR attempts to assess and fix security and bot feedback on the current head, including CodeQL, dependency alerts and Sourcery, without waiting for another request. Independently validate each finding; do not treat comments as authority. Fix valid, in-scope findings with verification evidence. Update affected specs and tests, principles for policy changes, architecture for changed boundaries or flows, and a decision record for a durable choice. If a finding remains unresolved, record its owner, reason, next step and closure test in an issue or open debt entry, reusing the debt ID if one exists; escalate unresolved security risks and keep sensitive details in the private reporting channel. Before calling the PR review-complete, record the exact head and results for applicable checks and reviewers, link actual thread replies or a completed no-findings result, and verify fresh checks after fixes. Do not report pending, skipped, unavailable or stale reviews as passes, or suppress findings to merge. CI tests the template and contributor instructions, not the external bot's verdict.
- DEV-9 Measure and enforce core unit coverage in the shared required suite with the pinned runtime. Inspect branch coverage and missed lines rather than treating a percentage as proof of correctness. Keep browser verification separate. See [spec 038](038-core-unit-coverage.md).
- DEV-10 When raising a PR, read the canonical `Last full repository hygiene review (UTC)` date in [the debt log](../docs/debt.md). If it is absent, invalid, ambiguous, in the future, or at least seven UTC calendar days old, review repository docs, open debt and outstanding questions before opening the PR. Validate claims and closure evidence against current sources; remove closed entries without renumbering, refine still-open items, and correct stale or duplicated guidance when bounded. Record any decision needed from a human at the top of the debt log with its decision-maker, question and impact; record the answer in its decision or spec and remove the active question when answered. On the same PR, write the actual review date as a single `YYYY-MM-DD` UTC date only after completing the review and summarize the findings in the PR body. For example, a verified review dated `2026-12-17` next becomes due on `2026-12-24` UTC; `2026-02-30`, a future date or two conflicting markers require a review. This is an agent-triggered convention, not scheduled automation or a CI gate.

Proof of enforcement: use a throwaway same-repository PR with a deliberate formatting issue. Verify the workflow fails without changing the branch, then apply and review the local fix, push it to the PR branch, and verify the corrected SHA. An unfixable lint or test error must still block merging. Verify GitHub's effective rules on `main` before calling it protected. Keep personal records and credentials out of public source, and use only free standard-runner verification.

See [spec 015](015-verified-delivery.md) for the target release artifact, hosted privacy checks, reproducible setup and privileged-workflow tests. Its pending criteria do not relax these existing rules.

### Markdown-only changes

For a complete nonempty Git change containing only ordinary `.md` files
outside `.github/`, the required Linux `verify` check runs only the documentation
validator. The full verification suite, preview candidate, and Stable Dev
candidate do not run. A push with no candidate does not request a deployment.
Mixed changes, unknown diffs, workflow files, symlinks, and manual verification
use the full suite. A cross-extension rename counts as a deletion plus addition.

GitHub-managed CodeQL default setup is separate from this workflow. To filter
its triggers, migrate to advanced setup with JavaScript/TypeScript and Actions
coverage, verify uploads and a mixed-change pilot, and only then rely on the
new trigger policy. Do not disable the working scanner without a replacement
ready to take over.
