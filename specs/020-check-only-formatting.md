# 020 • Check-only source formatting

Contributors need one predictable formatting check from both the terminal and the required PR job, with a local fix that does not need a write-enabled CI workflow.

Scope: enforce one terminal LF on nonempty tracked Markdown, MJS, CSS and JSON, plus no trailing spaces or tabs on JSON lines. Validate that JSON parses without reserializing it. Preserve interior whitespace in other files, including Markdown hard breaks and JavaScript strings. Ignore YAML (terminal line breaks can be data in block scalars), HTML and test/fixtures so pasted-table examples remain byte-exact. This is not a general style linter or formatter.

| ID | Acceptance criterion |
| --- | --- |
| FORMAT-1 | Check fails without writing; local fix applies only the scoped whitespace changes and a second fix is a no-op. |
| FORMAT-2 | Malformed JSON and unsafe file types fail visibly; no fixes are applied when such an input is found. |
| FORMAT-3 | The required job uses the existing shared npm test command, which invokes the read-only formatter. |

Example: a Markdown file missing its last newline is reported by `npm run format:check`; `npm run format:fix` adds it but preserves the two spaces that intentionally render a hard break. Review and commit the resulting diff, then run `npm test`.

Assumes a normal local Git checkout, without concurrent filesystem modification while fixing. New files are checked once staged. No runtime dependency, credentials, trusted bot write-back or deployment change. Trusted automatic write-back and its enforcement evidence remain separate work under [D6](../docs/debt.md) and [DEV-4](003-development-workflow.md). No new product decisions required for this scope.
