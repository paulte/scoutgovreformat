# 0007 • Classify tracked files before formatting

Proposed 2026-12-16

The extension filter and initial formatting exemptions left some authored files unchecked. A blanket formatting pass could change clipboard data or Make recipe whitespace. Separate hook and CI lists could diverge.

Use one explicit policy for the staged hook and tracked-file commands. Remove the hash exemptions. Use locked Prettier and the npm WebAssembly build of shfmt so contributors need no separate shell formatter installation. Inspect Make indentation as text because evaluating a Makefile can execute commands. The existing trust limits on automated PR repair remain in force.

New file types need a policy before commit. The hook can fix eligible worktree files but never stages them. The Make check covers indentation conventions only. See [spec 039](../../specs/039-format-coverage.md).
