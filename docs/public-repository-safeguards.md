# Public repository safeguards

Keep personal data, real membership exports, credentials and real examples out of commits, issues, PRs, artifacts and logs. Use synthetic fixtures only. If a credential is exposed, revoke or rotate it first; deleting Git history does not recall public copies.

## Verified settings

- Both [main rulesets](main-protection.md) are active: PR-only, no bypass, no force pushes or deletion, and a required GitHub Actions `verify` check on an up-to-date branch.
- [Advanced Security](https://github.com/paulte/scoutgovreformat/settings/security_analysis): dependency graph, Dependabot alerts and security updates, and private vulnerability reporting were already enabled. Secret scanning alerts and push protection are enabled. [CodeQL default setup passed](https://github.com/paulte/scoutgovreformat/actions/runs/49643525720) on standard runners for JavaScript/TypeScript and Actions. Copilot Autofix and the metered AI scans are off.
- [Actions settings](https://github.com/paulte/scoutgovreformat/settings/actions): approvals are required for all outside contributors running fork PR workflows. Default token permissions are read-only, and Actions cannot approve pull requests. Workflow steps use pinned Actions. Keep secrets out of PR jobs and never execute PR code in the write-enabled merge workflow.

CodeQL reports findings separately for now; only the existing `verify` check is mandatory. Publishing and dependency automerge are not enabled by these safeguards. Renovate proposes routine updates; Dependabot handles security updates. Free standard runners only. Recheck runner billing before changing the repository's visibility or runner class.
