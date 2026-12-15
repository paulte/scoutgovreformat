# Working agreement for AI contributors

Read README.md, docs/architecture.md, docs/decisions/, docs/debt.md and the relevant specs before editing. Git is the project memory. Do not rely on a previous chat.

1. Start with a numbered spec in specs/. Record the user need, scope, examples, acceptance criteria with stable IDs and unresolved questions. Mark assumptions explicitly. Resolve privacy and cost questions with the owner before changing boundaries.
2. Add tests named for those criteria. Use synthetic examples. Never commit user files, tokens or real datasets.
3. Implement the smallest change satisfying the spec. Keep deployment assets in site/. Use relative URLs. No paid services, metered AI calls, larger runners or paid overages.
4. Update the architecture when data flow changes. For a durable choice add a numbered decision with date, status, context, options, rationale and consequences. Supersede prior decisions by linking a new one. Record deferred work in docs/debt.md with impact, trigger and closure test.
5. Run node --test and exercise changed browser flows. Report spec IDs, evidence, remaining debt and deployment status in the PR. Never claim checks you skipped. Update spec status when verified.

Use Actions for repeatable checks and releases. AI authors work from the repository using an operator-provided assistant. Do not assume a paid model or credentials exist in CI.
