# Working agreement for AI contributors

Read README.md, docs/architecture.md, docs/decisions/, docs/debt.md and the relevant specs before editing. Git is the project memory. Do not rely on a previous chat.

1. Do all features and fixes on branches from `main`; merge only through a PR. Never push, force-push or bypass checks on `main`. Protect `main` in GitHub and require test and lint checks. The [branch protection runbook](docs/main-protection.md) defines the reviewed rulesets and how to verify GitHub is enforcing them. Where the current plan prevents enforcement, record the gap; do not expose the repo or incur costs to work around it.
2. Start with a numbered spec in specs/. Record the user need, scope, examples, acceptance criteria with stable IDs and unresolved questions. Mark assumptions explicitly. Challenge a spec before building if its outcome is not testable, does not fit a deliverable capability or conflicts with constraints. Resolve privacy and cost questions with the owner before changing boundaries.
3. Add tests named for those criteria. Use synthetic examples. Never commit user files, tokens or real datasets.
4. Implement the smallest change satisfying the spec. Keep deployment assets in site/. Use relative URLs. No paid services, metered AI calls, larger runners or paid overages.
5. Update the architecture when data flow changes. For a durable choice add a numbered decision with date, status, context, options, rationale and consequences. Supersede prior decisions by linking a new one. Record deferred work in docs/debt.md with impact, trigger and closure test.
6. Run node --test and exercise changed browser flows. Report spec IDs, evidence, remaining debt and deployment status in the PR. Never claim checks you skipped. Update spec status when verified.

The spec, tests, implementation and affected docs for each increment belong in the same PR. If a change has no documentation impact, say why in the PR. Check the debt log and related specs before editing. Every PR must state whether it removes, better explains or adds debt. Link affected entries and evidence, record what remains open, and close debt only when its closure test passes. If nothing is related, say so. Give higher-impact changes a clear rollback path.

Pin all versions and keep them current through tested automatic updates. A dependency update may merge automatically only when the relevant checks pass on its current commit. Record untested paths as debt. See [the dependency policy](docs/dependency-automerge.md).

Use Actions for repeatable checks and releases. Automatically fix deterministic lint and formatting issues on trusted PR branches, and run lint and tests on the corrected commit. Fail on unfixable issues; never give untrusted PR code write access or let an autofix job bypass `main` protection. Keep checks read-only by default, pin Actions and lint tools, and make checks reproducible locally. See [spec 003](specs/003-development-workflow.md). AI authors work from the repository using an operator-provided assistant. Do not assume a paid model or credentials exist in CI.
