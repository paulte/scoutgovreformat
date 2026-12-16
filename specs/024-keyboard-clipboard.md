# 024: Keyboard access to clipboard inspection

**Status:** Automated interaction coverage; native Safari clipboard and VoiceOver proof pending.

A Scout volunteer who uses a keyboard or assistive technology needs to paste a table, inspect it, and clear the results without a pointer. Use visible focus and existing live-region semantics rather than moving focus from the paste field to announce a result.

| ID     | Acceptance                                                                                                                                                                                                                                                                                                                                          |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A11Y-1 | Tab reaches the labelled paste control and Clear, with a visible focus outline. Paste starts inspection without another control; focus stays in the paste field through the worker result.                                                                                                                                                          |
| A11Y-2 | Checking the paste, successful inspection and explicit Clear expose status messages; rejected input exposes an alert without displaying the source. Clear removes the preview and returns focus to the paste control.                                                                                                                               |
| A11Y-3 | Required Chromium verification exercises the staged HTTP and disconnected editions. The required Linux suite also runs the focused disconnected Playwright WebKit journey. A separate non-gating macOS job runs that same smoke. Neither a synthetic paste event nor Playwright WebKit demonstrates the native Apple Safari clipboard or VoiceOver. |

## Verification

- Run the shared `npm test` on a clean checkout; the Chromium journeys run through both production entry points and WebKit exercises the disconnected edition.
- Shared setup installs WebKit on Linux and macOS. For a focused check using the existing pinned Playwright package, run `./node_modules/.bin/playwright install webkit`, then `node offline.mjs` and `node scripts/browser.mjs --webkit-journey`. On macOS WebKit, the test can use Option-Tab when the host preference makes plain Tab skip buttons; it does not change system settings. Pass `--stage DIRECTORY` after the mode to check an existing staged candidate.
- Before claiming Safari support, on a Mac open the built disconnected HTML in Safari. Copy a **synthetic** HTML table from another local page, Tab to the labelled paste field (enable full keyboard navigation if needed), paste with Command-V, wait for the automatic result, and activate Clear by keyboard, and confirm results and alerts with VoiceOver enabled. Check an invalid paste as well. This manual step has not been run; the automated checks verify markup semantics and keyboard operability, not the actual spoken output.

The fixture is synthetic and automation does not change the system clipboard. No new application dependency or runtime data path is introduced. Which Safari versions to support remains open. See [WCAG 2.2, Keyboard, Focus Visible and Status Messages](https://www.w3.org/TR/WCAG22/).
