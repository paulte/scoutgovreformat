# 028: Opinionated source formatting

**Status:** Implemented; deployment is unchanged.

Dot and contributors need the same safe formatting fixes for authored JavaScript, HTML, Markdown, YAML, CSS and JSON without trusting a write-enabled CI workflow. The formatter has no role in parsing volunteer input and is not part of either shipped app. This supplements [spec 020](020-check-only-formatting.md); the existing atomic replacement primitive remains in use.

| ID      | Acceptance                                                                                                                                                                                                                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| STYLE-1 | The pinned formatter fixes eligible authored text in all six formats; a second fix is a no-op. Preserve Markdown hard breaks, inline HTML adjacency and YAML block scalar data.                                                                                                           |
| STYLE-2 | The shared `npm test` command checks formatting without writing. A new or changed, unformatted file fails; a format-sensitive excluded file stays byte-exact.                                                                                                                             |
| STYLE-3 | A repository-local, opt-in pre-commit hook inspects staged paths with the same formatting rules. Safe fixes update only those worktree files and halt the first commit for review and re-staging. Invalid, unsafe or partially staged files block the commit without modifying the index. |
| STYLE-4 | Hook installation does not replace existing hook configuration or installed hooks. A skipped hook cannot bypass the required read-only CI check.                                                                                                                                          |

Example: if a staged Markdown table and workflow need formatting, the hook fixes only those files. Review the changes, stage those two files again, and retry. If a staged file also contains unstaged edits, keep them by separating or stashing those edits before retrying.

Generated assets, vendor files, dependency lockfiles, clipboard fixtures and the HTML template with literal offline packaging markers stay out of automatic fixes. The exact initial hashes of unchanged legacy files avoid a repository-wide restyle: edit any such file and the normal check applies. Never add exemptions for new formatting errors. CI keeps the full suite, including Actions lint and browser tests. A formatter is not a replacement for syntax or security checks.
