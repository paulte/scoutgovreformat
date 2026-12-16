# 006 • Protect main in GitHub

The GitHub repository must enforce changes to `main` through PRs. Keep the protection policy reviewable in Git, without introducing an admin credential into CI.

- MAIN-1 An active GitHub ruleset on exactly `main` requires PRs, resolves review conversations, blocks force pushes and deletion, and grants no bypass. No mandatory second approver for a solo-maintained repo.
- MAIN-2 A separate active ruleset requires both GitHub Actions checks: Linux `verify` and macOS `verify-macos`, on a head up to date with `main`. Activate this rule only after confirming both real non-skipped checks that covers the required tests and lint in this repo.
- MAIN-3 Test the committed rulesets locally. After the reviewed PR lands, import them as a repo administrator and read GitHub's effective rules. A file or green fixture test does not demonstrate enforcement.

Keep visibility and billing unchanged. Do not enable automatic merging before both rulesets and real, non-skipped verification on both platforms are confirmed.
