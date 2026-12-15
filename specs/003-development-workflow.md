# 003 • Development and release checks

Accepted as a working agreement. Enforcement is tracked separately in D5 and D6. Scope: development workflow only; no app behavior, hosting, privacy or cost changes.

- DEV-1 Every feature or fix starts from `main` on a branch and reaches `main` through a PR. Reject direct pushes, force pushes and deletion of `main`; require the test and lint checks before merge.
- DEV-2 Start with an agreed, numbered spec and observable acceptance criteria. Challenge requirements that cannot be delivered as a testable capability or conflict with privacy, cost or scope. Revise or split the spec before implementation.
- DEV-3 Deliver one useful increment per PR. Include the spec, tests mapped to acceptance IDs, implementation and affected docs together. Use synthetic examples and capture browser evidence for browser behavior. If there is no doc impact, explain why in the PR.
- DEV-4 GitHub Actions applies deterministic lint and format fixes on trusted PR branches only, then runs lint and tests against the corrected commit. An unfixable issue fails visibly. Where Actions cannot safely write back, show the patch or command and fail the check. No write-enabled workflow may run untrusted PR code or write to `main`.

- DEV-5 Review related specs and the debt log before editing. Close a debt item only when its closure test passes. Keep changes small, record evidence and remaining unknowns, and name a rollback for changes affecting deployment, data handling or user-visible behavior.
- DEV-6 Run checks with read-only permissions by default. Give write access only to the separately gated formatter and give deployment credentials only to the release step. Reuse the same deterministic checks locally and in Actions, including workflow syntax. Pin Actions to full commit SHAs and lock tooling with integrity data. Use one update proposer per ecosystem and automatically merge version updates only with relevant, current passing tests. Wait seven days for routine releases; security fixes skip the wait, not the tests. See [spec 005](005-dependency-automerge.md).

## Patterns reused

- Home Assistant: check debt before changing anything; document verified behavior and rollback.
- Calmerge and Tampermonkey Tools: lint workflow syntax and use pinned Actions.
- Tampermonkey Ocado: tightly scope formatter write-back instead of giving PR tests a write token.
- Tampermonkey Tools and the utility repos: avoid duplicate update bots and delay routine dependency updates.

These are principles, not a reason to copy Python tooling, maintenance jobs, external services or new runtime dependencies into this static application.

Proof of enforcement: use a throwaway same-repository PR with a deliberate formatting issue. Verify the workflow corrects that branch, checks the corrected SHA and blocks an unfixable lint or test error. Verify GitHub's effective rules on `main` before calling it protected. Keep private source and paid Actions usage blocked.
