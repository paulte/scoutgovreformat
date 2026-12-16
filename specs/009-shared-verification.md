# 009 • Local and pre-merge verification

Status: Implemented for VERIFY-1–3 in the shared local command and protected PR job. See the PR's `verify` result for execution evidence. Hosted preview checks are outside this scope (D2 for hosted verification).

Every automated acceptance check must be runnable on a developer machine and enforced on pull requests. No credentials, personal data or deployment required.

- VERIFY-1 After locked setup, npm test runs workflow lint, dependency validation, Markdown validation, offline build, syntax, Node and browser tests. Any failure exits nonzero.
- VERIFY-2 The required verify job runs that command on every PR. No CI-only test list or browser opt-out. Deployment remains separate.
- VERIFY-3 Exercise both HTTP and disconnected file editions with synthetic pasted text. Check literal markup, search, visible columns, clearing, back navigation, network and storage (SCOUT-1/2/3/5, PRIV-1/2/3).

- VERIFY-4 The required Linux gate runs the full Chromium suite and the focused disconnected Playwright WebKit clipboard and keyboard journey. The macOS WebKit smoke runs separately on a schedule or manual dispatch, is not a dependency of any merge or release, and reports failures normally through GitHub Actions notifications.
