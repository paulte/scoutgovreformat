# 005 • Pinned, tested dependency updates

Partially implemented. Pin every dependency, tool and action to a reproducible version, commit or lockfile as appropriate. Use Renovate to propose updates and automatically merge versions once automated tests cover the affected capability. Do not exclude an update just because it is major; do not merge any update when coverage is missing. Keep security updates outside the routine seven-day waiting period, not outside verification.

- AUTO-1 Renovate is the update proposer. Any eligible repository-managed merge uses the exact-head GitHub Actions workflow in this repo, not the shared action or Renovate-native merge. Development npm updates and deployment tools have separate locks; deployment changes are excluded from the automated merge gate.
- AUTO-2 Only labeled same-repository Renovate PRs targeting `main` qualify. Require strict protected-branch verification and actual successful Linux `verify` and macOS `verify-macos` jobs from the same ordinary PR run attempt, tied to the current PR, head and base. Block forks, drafts, excluded paths, skipped, stale or failed checks. Do not check out PR code in the write-enabled job.
- AUTO-3 Start with dependency-only npm manifest/lockfile paths after meaningful install/build coverage is present. The root manifest now locks development tools for shared verification. Workflow, deployment, and merge-gate updates receive Renovate PRs but remain manual until an independent check covers their behavior. Track missing coverage instead of automatically trusting a passing unrelated test.
- AUTO-4 Exercise positive and negative gate paths with fixtures, then prove a real merge on a disposable dependency PR only after protection, CI coverage and cost settings have been verified.

No repository settings or published assets are changed by this PR.
