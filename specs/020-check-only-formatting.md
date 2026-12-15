# 020 • Check-only source formatting

The active user-facing formatter and hook build on this safety baseline; see [spec 028](028-opinionated-source-formatting.md).

Contributors need one predictable formatting check from both the terminal and the required PR job, with a local fix that does not need a write-enabled CI workflow.

Scope: enforce one terminal LF or CRLF (preserving the file’s existing line endings) on nonempty tracked Markdown, MJS, CSS and JSON, plus no trailing spaces or tabs on JSON lines. Validate that JSON parses without reserializing it. Preserve interior whitespace in other files, including Markdown hard breaks and JavaScript strings. Ignore YAML (terminal line breaks can be data in block scalars), HTML and test/fixtures so pasted-table examples remain byte-exact. This is not a general style linter or formatter.

| ID       | Acceptance criterion                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| FORMAT-1 | Check fails without writing; local fix applies only the scoped whitespace changes and a second fix is a no-op. |
| FORMAT-2 | Malformed JSON and unsafe file types fail visibly; no fixes are applied when such an input is found.           |
| FORMAT-4 | Deleting tracked files and checking CRLF worktrees works without changing YAML.                                |
| FORMAT-5 | Files changed after scan are rejected; staging failures do not truncate the original.                          |
| FORMAT-3 | The required job uses the existing shared npm test command, which invokes the read-only formatter.             |

Example: the baseline primitive reports a Markdown file missing its last newline; its write mode adds it but preserves the two spaces that intentionally render a hard break. Review and commit the resulting diff, then run `npm test`.

Missing tracked files are treated as working-tree deletions; other filesystem errors fail. Fixes stage complete content in the destination directory and atomically rename it after rechecking file identity and bytes. This is not an atomic compare-and-swap: avoid saving edits during the fix, and review the diff. A later file failure can leave earlier files successfully formatted. New files are checked once staged. No runtime dependency, credentials, trusted bot write-back or deployment change. CI write-back is out of scope by design under [DEV-4](003-development-workflow.md); a contributor or Dot commits reviewed local fixes and waits for fresh required checks. No new product decisions required for this scope.
