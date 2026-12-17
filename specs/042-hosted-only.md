# 042 • One hosted page

Volunteers handling member reports should use one web page without choosing a distribution by the sensitivity of their data. The app must still keep pasted records in the browser.

- HOST-1: No download link for the app or staged standalone HTML file. The verifier refuses an unexpected fifth file. Former standalone paths are not release assets. Historical deployments are out of scope. See the [page privacy checks](../test/privacy.test.mjs) and [stage tests](../test/shipped-files.test.mjs).
- HOST-2: The exact staged page still supports a synthetic clipboard import, timeline, keyboard and Clear workflows. The browser suite rejects unexpected HTTP requests or persistence after paste; preview and Stable Dev continue validating exact live assets and policy. See the [browser suite](../scripts/browser.mjs) and [staged delivery tests](../test/pages-release.test.mjs).
- HOST-3: Build and exercise the app over loopback HTTP with staged headers, including Chromium and focused WebKit. Keep release provenance and the macOS smoke path. See the [browser gate test](../test/browser-gate.test.mjs).
