# 038 • Core unit coverage

**Status:** Shared-verification coverage contract.

Use the pinned Node test runner to show which production logic is exercised. Keep the existing browser checks for the shipped app; unit coverage does not measure those checks or prove the app secure.

- COV-1 Run all Node unit tests exactly once via `npm run test:coverage` in `npm test`. Report line, branch and function coverage, including missed lines, in required Linux CI and in the local shared suite. No added install, service, token or write permission.
- COV-2 Measure `scout-table.mjs`, `input-limits.mjs`, `scout-model.mjs`, `expiry-dates.mjs` and `governance-timeline.mjs` under `site/` only. Count an included file even when no test loads it. Block verification below 95% lines, 90% branches or 95% functions across those files. These are aggregate floors, not per-file claims. The initial pinned-Node sample measured 97.37% lines, 92.86% branches and 96.59% functions, leaving limited headroom for meaningful new logic. Prefer adding targeted tests over changing scope, lowering floors or marking lines ignored.
- COV-3 The native GitHub README badge shows the real main push workflow only; it is not a deployment badge. A numeric core line badge must be a measured snapshot labelled with its source commit and linked to verification evidence, not a threshold or an unlabelled live claim.
- COV-4 Publish measured lines, branches and functions, their counts and floors, and the tested commit in the existing GitHub Actions job summary. Use the same coverage event as the gate; never rerun tests to make a badge. Reject absent, duplicate, malformed and incomplete coverage evidence. Do not copy fixture contents, use an external reporting service, or grant write permissions to CI.
