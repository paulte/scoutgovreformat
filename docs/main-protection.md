# Protect main in GitHub

## Verified live

Both GitHub rulesets are active, scoped to `main`, and have no bypass. [PR-only protection](https://github.com/paulte/scoutgovreformat/settings/rules/29623287) blocks direct updates, force pushes and deletion. [Strict CI](https://github.com/paulte/scoutgovreformat/settings/rules/29623609) requires the GitHub Actions `verify` job on an up-to-date branch. [The verification-only run](https://github.com/paulte/scoutgovreformat/actions/runs/49643362680) passed lint and tests without deploying. This closes D5. The checked-in policy also requires `verify-macos`.

[Disposable PR #77](https://github.com/paulte/scoutgovreformat/pull/77) proved that both `verify` (Linux) and `verify-macos` passed on the same PR head in [the ordinary PR verification run](https://github.com/paulte/scoutgovreformat/actions/runs/49813374164). Close the disposable PR without merging. This proves both jobs run, not that both are required to merge. On 16 December 2026, the active Strict CI ruleset still listed only `verify`. Apply the macOS requirement and verify the merge block below before calling the rollout complete.

## Re-apply if needed

The reviewed rulesets live in [`.github/rulesets`](../.github/rulesets/). GitHub does not pick them up automatically from Git. Once the protection PR is merged, import the JSON in **Settings → Rules → Rulesets → New ruleset → Import a ruleset**. Use an existing administrator session; do not grant CI an administration token. [GitHub import instructions](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository#importing-a-ruleset).

1. Import [main-pr-only.json](../.github/rulesets/main-pr-only.json) and confirm it is **Active**. It grants no bypass to maintainers or bots. It requires a PR, not a second reviewer, so a single maintainer can still make changes.
2. Confirm paid Actions usage is blocked, then enable verification per the README. With the lint/test workflow present on `main`, use a disposable PR to prove the Linux `verify` and macOS `verify-macos` jobs actually ran and passed on its current head. A skipped check is not evidence. Confirm both GitHub Actions check names exactly. Update the existing Strict CI ruleset to add the macOS check, using [main-required-ci.json](../.github/rulesets/main-required-ci.json) as the reference, and confirm it is **Active**. It requires an up-to-date base, so stale PRs must be updated and tested again.
3. View effective rules for `main` in GitHub, or read them with `gh api repos/paulte/scoutgovreformat/rules/branches/main`. Verify PR-only changes, deletion and force-push protection, and both strict required status checks. On a disposable PR confirm Linux green with macOS still pending blocks merging, and both current checks green remove the CI block; do not test by trying to push to live `main`.

If rollout must be reversed, keep automatic merges disabled and preserve PR-only protection and strict Linux verification; record the missing macOS enforcement as unresolved. Do not treat the disposable formatter dispatch as Renovate evidence.

Keep both rulesets active when pausing auto-merge. On this public repository, if `ACTIONS_SPEND_BLOCKED` is unset or not `true`, the required `verify` job fails before running tests instead of being skipped. GitHub then blocks the merge.

Before making the repository private, disable native GitHub auto-merge and the Renovate merge workflow; the public-only verification job will skip on a private repository. If the private plan cannot enforce both rulesets, keep the repository private, leave automatic merges disabled, and record the limitation in [the debt log](debt.md). Do not change visibility or incur costs as a workaround. Re-enable auto-merge only after both rulesets are enforced and both verification jobs actually pass.
