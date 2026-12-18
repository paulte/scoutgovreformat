# Dependency updates and automerge

Renovate proposes version updates and rebases its own branches when they fall behind `main`. Keep changes off bot-owned branches where possible. For ordinary PRs, refresh only the ready PR next in line to merge, with branch-owner consent and fresh checks on the updated head. Do not refresh all open branches after a merge. See [merge verification](../specs/007-merge-verification.md). Renovate-native automerge is off. The separate GitHub Actions workflow is the only repository-managed dependency-merge path. It requires human approval and replaces the shared merge action here because the final GitHub API request must specify the verified head SHA. GitHub's repository-level auto-merge is a separate opt-in for individually reviewed PRs. Every version should ultimately be pinned and kept current automatically, with a tested merge for each supported dependency type. Routine updates wait seven days; security fixes keep their checks. Major versions are not exempt from tests.

## Activation

1. This repository is public and uses free standard GitHub-hosted runners. Set `ACTIONS_SPEND_BLOCKED=true` only after confirming the runner and billing boundary. It enables verification, not billing protection. Keep both auto-merge paths disabled if CI or branch rules cannot be enforced; see [the visibility change runbook](main-protection.md).
2. Verify an active `main` ruleset requires PRs and strict, up-to-date GitHub Actions `verify` checks. The merge token must not bypass protection.
3. The required `verify` job installs the locked development dependencies and runs [the shared suite](../README.md#verify-before-merge), including Playwright Chromium and focused WebKit against the staged hosted app. Leave `AUTOMERGE_ENABLED` unset pending the disposable dependency PR proof in D7.
4. A same-repository Renovate PR labeled `automerge` can be evaluated after successful verification. If the owner approves after verification finishes, go to **Actions → Renovate automerge → Run workflow**, select `main`, and enter the PR number. This runs the same checks; it does not grant approval. The owner must not be the PR author, and the latest substantive review must approve the exact current commit. The gate allows only modified root npm manifest/lockfiles and only a completed, successful verify job for the current head/base. `no-automerge`, `wip`, and `work in progress` stop it. No branch update or deletion is done by this workflow. See [trusted merge review](../specs/018-trusted-merge-review.md) for evidence and limitations. The workflow does not enforce reviews on GitHub's manual or native-auto-merge paths; keep native auto-merge off until independent enforcement is in place.

Keep GitHub's public-repository restriction on `pull_request_target` in place. Labeling, reopening or marking a PR ready does not start this workflow; use successful verification or the manual check on `main` instead.

Workflow and deployment dependency changes remain manual until there is independent verification for them, including updates to the automerge action itself. Keep deployment secrets out of this workflow. A merge made with `GITHUB_TOKEN` does not start a new push workflow; use the existing manual publish dispatch if a release is needed. Disable `AUTOMERGE_ENABLED` to pause merging without stopping Renovate.

## Keep automated repair separate

Required formatting and lint run after a push, even without local hooks. The separate [formatting pilot](safe-pr-repair.md) writes only to the synthetic test PR. It does not write to Renovate or other bot-owned branches, request reviews, change merge permissions or deploy previews. Keeping their branches untouched lets the update bot own rebases and avoids invalidating exact-head approval or disrupting the event that starts ordinary PR verification.

Renovate's repository-managed gate requires a successful ordinary `pull_request` Verify run for the current head and base, a trusted approval of that head, and a merge request bound to the verified SHA. Those requirements also apply when the merge workflow is invoked manually. The pilot's `workflow_dispatch` Verify run is not an eligible substitute. Do not enable either merge path or bypass its checks to make the pilot pass.

Before expanding repair, use a disposable dependency-update PR to show the repair makes no write to it; normal verification, review and merge eligibility still work on the current head; and a stale, skipped, failed or dispatch-only Verify run cannot authorize a merge. Keep other bot-owned branches on their existing paths until equivalent evidence exists.

## Pinned tooling

Keep root npm and deployment-only npm dependencies exact and commit the corresponding locks. Renovate proposes updates to both package roots. Wrangler version and lock changes under `tools/pages-publish/` are manual-review changes, not candidates for the root npm automerge gate. Do not resolve a CLI on the first invocation: install from the lock with lifecycle scripts disabled and invoke the local binary. Verify pin policy in the shared suite (TOOLCHAIN-4/5). For a Wrangler update, run `npm ci --prefix tools/pages-publish --ignore-scripts` and `./tools/pages-publish/node_modules/.bin/wrangler --version` without deployment credentials. Do not enable Pages or deploy to prove a version bump.

## Hosted runner updates

GitHub can support a new runner label before actionlint recognizes it. The
Ubuntu 26.04 update keeps workflow lint required and adds a temporary exact
label in [actionlint's config](../.github/actionlint.yaml). Despite the config
key name, the jobs still use GitHub-hosted runners. Remove the entry when the
CI version of actionlint recognizes `ubuntu-26.04` itself, and rerun `verify`.

Renovate proposes updates to the actionlint pin in `scripts/setup.sh`. Update all four platform SHA-256 values from the matching verified upstream release before merging. Setup checks the committed hash before extracting the archive, so a version-only update fails closed. Keep these updates manual until checksum refresh and cross-platform verification are automated (D8).

## Main npm dependency audit

The README badge reports the latest **Main dependency audit** result on `main`. The job audits the root development lockfile and the separate Cloudflare publishing lockfile against the public npm advisory registry, without installing packages or running lifecycle scripts. An advisory at moderate severity or higher, a disabled audit, or a failed registry query makes the check fail. Open the run to distinguish these cases; the result is advisory and does not change branch protection.

The audit runs on relevant pushes and once a week to pick up newly published advisories. It can be run manually on `main` after a bot merge that does not emit a push workflow. The badge reflects the last completed run, not continuous coverage. It does not cover GitHub Action revisions, the browser extension or userscript, licences, or unpublished advisories. PR dependency review still checks proposed changes, and Renovate still proposes updates.
