# 038 • Core unit coverage

**Status:** Shared-verification coverage contract.

Use the pinned Node test runner to show which production logic is exercised. Keep the existing browser checks for the shipped app; unit coverage does not measure those checks or prove the app secure.

- COV-1 Run all Node unit tests exactly once via `npm run test:coverage` in `npm test`. Report line, branch and function coverage, including missed lines, in required Linux CI and in the local shared suite. No added install, service, token or write permission.
- COV-2 Measure `scout-table.mjs`, `input-limits.mjs`, `scout-model.mjs`, `expiry-dates.mjs` and `governance-timeline.mjs` under `site/` only. Count an included file even when no test loads it. Block verification below 95% lines, 90% branches or 95% functions across those files. These are aggregate floors, not per-file claims. The initial pinned-Node sample measured 97.37% lines, 92.86% branches and 96.59% functions, leaving limited headroom for meaningful new logic. Prefer adding targeted tests over changing scope, lowering floors or marking lines ignored.
- COV-3 Keep the GitHub README badge linked to the real `main` push verification workflow. Do not show numeric coverage, a publish promise or an advisory scan as a required check. Actual per-run numbers remain in the workflow log.
