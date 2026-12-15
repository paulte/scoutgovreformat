# 032 • Developer commands with Make

Contributors should be able to build and verify from the repository root without remembering the build order or changing the global Node installation. Use GNU Make on macOS or Linux. Example: run `make verify` on a fresh checkout, then `make format` and `make test` after edits.

- MAKE-1 Run the existing npm test and formatter commands. Use the exact Node version in .nvmrc, falling back to npm exec when needed. Propagate command failures.
- MAKE-2 Delegate clean verification to the same script as Actions. Build the HTTP and offline files before starting a loopback-only Python preview on port 8181 or a chosen port. Rebuild after edits with make build.
- MAKE-3 Clean only site/app.bundle.mjs and site/offline.html. Repeated cleanup must be harmless and must refuse a symlinked site directory. Keep dependencies, release candidates, fixtures and sources.
- MAKE-4 Show available commands with plain make. Tests for the wrappers run in the shared suite using disposable fixtures.

No changes to application behavior, CI permissions or deployment. No automatic watch or reload.
