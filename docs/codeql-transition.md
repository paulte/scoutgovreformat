# Scoped CodeQL cutover

Keep GitHub-managed CodeQL default setup enabled while this workflow is reviewed.
With `SCOUT_CODEQL_ADVANCED` unset, routine advanced jobs do not run. The
same-repository migration PR and manual dispatch are exceptions: they scan both
languages without uploading results. Keep the opt-in off during rehearsal and
repeat the manual smoke test on `main` before changing security settings. Verify the currently
configured languages, query suite, runner, and schedule in GitHub match this
replacement; if not, update the replacement before cutover.

GitHub [blocks advanced analysis uploads while default setup is enabled](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/results-different-than-expected).
There is no overlap for proving uploads. Coordinate a short cutover window
with no merges: disable default setup, set `SCOUT_CODEQL_ADVANCED=true`, and
immediately dispatch the workflow against the current `main` commit. Check
that both language analyses complete and appear in Code Scanning for that
commit. Then run a disposable Markdown-only PR and a mixed PR to prove the
routing. Do not change the required Verify rule or deployment permissions.

If the custom workflow is disabled, enable it only for cutover. If either
language cannot upload results, remove the opt-in and immediately re-enable
default setup, verify its analysis, and resume merging only after scan coverage
is restored. Keep weekly scheduled scans and manual scans even when repository
changes are all Markdown.
