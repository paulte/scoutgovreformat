# 031 • Plan narrow automatic PR repairs

**Status:** Local planner implemented; webhook, trusted formatter on main and live proof are prerequisites for activation.

A maintainer should not have to repair routine formatting failures by hand. When a maintainer-authored PR opens or changes, Dot can plan narrowly scoped safe source formatting through its existing GitHub connection. Required checks are unchanged and must run on the resulting real commit; local pre-commit remains optional. There is no CI writeback, automatic merge, app behavior change, real Scout data, or new credential.

Example: a fully identified change to `site/example.mjs` is formatted as data by the pinned trusted formatter. A stale ref, fork, changed formatting policy or malformed included file produces no edits. If no edits are needed, no commit is created. There is currently no approved lint writer; unfixable lint stays a real failure.

| ID       | Acceptance                                                                                                                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REPAIR-1 | Skip a closed, draft, fork, non-owner, unexpected branch or stale-head request.                                                                                                                                     |
| REPAIR-2 | Plan idempotent formatting only for allowlisted ordinary UTF-8 source blobs; fixture and generated files stay unchanged. A clean repeat proposes no commit.                                                         |
| REPAIR-3 | Fail closed on incomplete/unsafe path or blob metadata, verification-control edits, malformed inputs or failed formatter validation. A rejected result contains no edits.                                           |
| REPAIR-4 | Before activation, a disposable same-repo PR proves update lease, no-op repeat, exact-head GitHub Actions rerun and refusal on a race. A failed or unfixable case remains visible without applying partial changes. |

Assumptions: GitHub remains the source of PR metadata and Git blobs; the trigger cannot authorize arbitrary event payloads. The trusted formatter on protected main must be independently reviewed and use locked dependencies, explicit options and no PR-supplied plugins or configuration. Open decision: verify event delivery and check reruns in a scoped pilot before broadening to more formats, branches or lint rules. See [the operator procedure](../docs/safe-pr-repair.md) and [D9](../docs/debt.md).
