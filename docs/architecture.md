# Architecture

GitHub stores code, specifications, decisions and tests. Actions builds the offline edition, checks the client and can upload site/ to Cloudflare Pages. Only static assets are public. No server functions, database, login, analytics or user data API.

A user chooses Copy to Clipboard on scouts.org.uk and pastes the HTML table. `app.mjs` prefers the clipboard's HTML representation and accepts literal HTML text if needed. Paste starts a cancellable worker inspection immediately; no rows are shown until header and row-width validation pass. Clear or replacement discards the input and pending work. A dedicated, disposable worker uses the pinned parse5 library to build a bounded plain JavaScript tree and extracts cell strings only; it never creates browser elements from the input or preserves links or attributes. The build uses esbuild to bundle this code once for both editions and carries the bundled libraries' licence notices. `table-view.mjs` filters and projects those strings for the on-screen preview. See [decision 0004](decisions/0004-scouts-clipboard.md). The preview displays 50 rows at a time using text nodes. There is no member-data export. Clear and page lifecycle handlers discard references. Data is lost on reload.

The host sees ordinary asset requests including IP addresses. The client never submits data. A compromised release, browser extensions, cloud clipboard, keyboard services and device backups are outside this boundary. Clear cannot erase system clipboard or browser history snapshots or guarantee memory erasure. For sensitive use distribute a reviewed offline copy and disconnect before opening it. Keep Cloudflare analytics, injected scripts and third-party integrations off.

[Shared verification](decisions/0003-shared-verification.md) uses development-only Playwright and a temporary loopback server. The browser checks run on synthetic inputs, with a fresh context for each edition. Only site/ ships.

The worker is built into both editions; the blob URL contains only trusted application code, and the worker inherits the page's no-network policy. Pasted input travels only as a string inside the browser. Clear, replacement and page navigation terminate an in-flight worker; a ten-second timeout caps pathological parsing. See [untrusted clipboard handling](../specs/013-untrusted-clipboard.md).

The in-memory data model is defined in [spec 014](../specs/014-scouts-input-model.md). It separates person identity, role observations and shared evidence without applying compliance rules. The parser worker builds it from the validated table; the preview keeps its original rows and uses the person index for its summary. Clear drops the whole snapshot.

The worker checks each role observation against its source row and verifies that the person index and unlinked list cover the rows exactly once before returning a snapshot. The optional [inspection log](decisions/0006-private-debug.md) renders bounded local progress, timing and source counts, including sampled name and role labels only when explicitly enabled. It never persists or transmits those values.

The [data structure inspector](../specs/027-model-inspector.md) reads one observation on demand. The worker records column indexes that no model field consumed. The page uses these indexes to display extra fields alongside the selected role, its evidence and issue references. Preview filters and diagnostics are independent. Closing the panel removes rendered observations. Clear, navigation and a new paste discard the snapshot.

[Spec 026](../specs/026-role-learning-decisions.md) defines a tested, role-level learning decision for a future summary. The current preview does not consume it and does not determine compliance.
