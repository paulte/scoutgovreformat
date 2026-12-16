# 007 • Evidence before merge

Require actual current verification rather than a skipped check. Keep the repository on free standard runners, preserve manual review of workflow, deployment and permissions changes, and do not enable unattended Renovate merging during this rollout.

- MERGE-1 On this public repository, disabled verification fails the required job. Keep the job name `verify`. It deliberately does not start a potentially billable runner if the repository is made private. Disable native and bot automerge and recheck protection before changing visibility; GitHub can treat skipped checks as passing.
- MERGE-2 Fail `verify` for broken tracked relative Markdown paths, malformed escaping, unresolved conflict markers or unclosed fences. Ignore fenced examples and external URLs. Fragments are not validated. A disposable PR must go red with a known broken link and green once the same link is fixed.
- MERGE-3 Do not set up a bulk or automatic refresh of open PRs when `main` advances. Refresh only the ready PR next in line to merge, and only if it is behind. Use GitHub's **Update with rebase** for ordinary branches with branch-owner consent. Stop on conflicts and coordinate with the owner. Leave Renovate to update its own branches. Keep strict branch protection, and require fresh verification and review on the updated head before merging. Refreshing several branches after every merge can repeatedly queue Linux and macOS checks for PRs that are not ready to merge.
- MERGE-4 Once the gate is proven on GitHub and reviewed, enable native opt-in automerge for individual reviewed PRs. Keep `AUTOMERGE_ENABLED` unset until a safely scoped dependency PR is proved end to end.

Review the debt log on every PR. The Markdown check improves validation; it does not prove a claim about live settings without separate evidence and does not close formatting autofix debt.
