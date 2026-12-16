# Protect main in GitHub

## Verified live

Both GitHub rulesets are active, scoped to `main`, and have no bypass. [PR-only protection](https://github.com/paulte/scoutgovreformat/settings/rules/29623287) blocks direct updates, force pushes and deletion. [Strict CI](https://github.com/paulte/scoutgovreformat/settings/rules/29623609) requires the GitHub Actions `verify` job on an up-to-date branch. [The verification-only run](https://github.com/paulte/scoutgovreformat/actions/runs/49643362680) passed lint and tests without deploying. This closes D5.

The required Linux job runs Chromium and the disconnected WebKit journey. The independently scheduled macOS smoke check must not be added as a required status. Historical [PR #77](https://github.com/paulte/scoutgovreformat/pull/77) proved the former macOS job could run, not that it was required.

## Re-apply if needed

The reviewed rulesets live in [`.github/rulesets`](../.github/rulesets/). GitHub does not pick them up automatically from Git. Once the protection PR is merged, import the JSON in **Settings → Rules → Rulesets → New ruleset → Import a ruleset**. Use an existing administrator session; do not grant CI an administration token. [GitHub import instructions](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository#importing-a-ruleset).

1. Import [main-pr-only.json](../.github/rulesets/main-pr-only.json) and confirm it is **Active**. It grants no bypass to maintainers or bots. It requires a PR, not a second reviewer, so a single maintainer can still make changes.
2. Confirm paid Actions usage is blocked, then enable verification per the README. Use a disposable PR to prove the required Linux `verify` job runs both browser engines and passes on the current head. A skipped check is not evidence. Confirm the existing Strict CI rule matches [main-required-ci.json](../.github/rulesets/main-required-ci.json) and is **Active**.
3. View effective rules in GitHub or run `gh api repos/paulte/scoutgovreformat/rules/branches/main`. Confirm PR-only changes, deletion and force-push protection, and strict GitHub Actions `verify` on an up-to-date base. On a disposable PR, confirm failed or pending verification blocks a merge and passing it removes the CI block without waiting for macOS. Never test by pushing to live `main`.

Do not treat the disposable formatter dispatch as Renovate evidence.

Keep both rulesets active when pausing auto-merge. On this public repository, if `ACTIONS_SPEND_BLOCKED` is unset or not `true`, the required `verify` job fails before running tests instead of being skipped. GitHub then blocks the merge.

Before making the repository private, disable native GitHub auto-merge and the Renovate merge workflow; the public-only verification job will skip on a private repository. If the private plan cannot enforce both rulesets, keep the repository private, leave automatic merges disabled, and record the limitation in [the debt log](debt.md). Do not change visibility or incur costs as a workaround. Re-enable auto-merge only after both rulesets are enforced and the required dual-browser verification actually passes.
