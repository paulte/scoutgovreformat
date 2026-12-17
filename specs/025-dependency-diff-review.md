# 025 • Review dependency changes before merge

## Need and scope

The maintainer needs to distinguish a PR that adds a known vulnerability from an existing dependency alert. The public repository already has a dependency graph, Dependabot alerts and CodeQL, but those do not make dependency-diff review a required merge check. Use the graph's advisory data, not an install or execution of a proposed dependency. No changes to permissions settings, merge rules, unattended merges or publication are in scope.

## Acceptance criteria

| ID    | Observable result                                                                                                                                                                                                                                                                                                                                                      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEP-1 | Each pull request to main gets a dependency-review check on a standard Linux runner. The check reads the complete Git diff with the classifier from the base revision and a read-only token. Proven Markdown-only changes skip the pinned GitHub advisory action. Missing or uncertain classification runs it; never execute PR code or install proposed dependencies. |
| DEP-2 | The action is configured to fail on newly introduced moderate, high or critical advisories in runtime, development or unknown scopes, report in the check, and never post a PR comment. Tests reject policy changes that disable checking, omit a scope, raise the threshold or grant write access.                                                                    |
| DEP-3 | Verification is not treated as merge enforcement. Before making it required or enabling dependency automerge, separately prove that a clean PR succeeds and a known-vulnerable addition fails the hosted check and is rejected by branch protection. Do not add or run a vulnerable dependency in this repository to prove it.                                         |

Example: a PR that upgrades a dev-only tool to a graph-recognized version with a high-severity advisory is expected to fail dependency review even if the app bundle does not include that tool. A fix that removes an existing affected version is not a newly introduced vulnerability.

Assumptions: GitHub provides the dependency graph and advisory data for the public repository. This check only covers changes the graph and advisories know about; it cannot certify that a dependency is safe, detect every dependency format, or prove branch protection. The local suite verifies the actual workflow configuration and that unsafe variants are rejected, not GitHub's live advisory classifier. A separate disposable GitHub policy probe remains open. Do not treat a skipped, missing or incomplete comparison as evidence of safety. See [GitHub dependency review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review) and [trusted merge review](018-trusted-merge-review.md).
