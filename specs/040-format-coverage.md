# 040 • Formatting coverage

**Status:** Implemented in the shared formatter. See [decision 0008](../docs/decisions/0008-format-coverage.md).

Contributors need to know which tracked files get formatted before a commit. Extend [STYLE-1–4](028-opinionated-source-formatting.md) and [MAKE-1](032-make-commands.md) without changing application behavior or expanding unattended repair permissions.

- FMT-1 Format authored fixture JavaScript and shell scripts including the pre-commit hook. Keep raw clipboard fixtures byte-exact. Reject malformed shell without executing it. Preserve executable bits and actionlint pin refresh.
- FMT-2 Check Make recipe tabs without running Makefile content or rewriting recipes. Report ambiguous indentation for manual repair.
- FMT-3 Classify tracked paths as formatted, validated or intentionally excluded. Report and reject unclassified paths in shared checks and staged commits. Remove the old hash exemptions and format all previously exempt files. Include the Makefile in the check-change report.
- FMT-4 Use the same policy in npm, Make and the staged hook. CI remains read-only. Example: run `make hooks` once, stage a shell script, run `make format`, review, re-stage and run `make format-check`. Inspect coverage with `make format-report`.

Assume tracked source and the repository's current tab-based Make dialect. New file types require an explicit policy. No open questions.
