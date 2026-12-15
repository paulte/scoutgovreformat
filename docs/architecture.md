# Architecture

GitHub stores code, specifications, decisions and tests. Actions builds the offline edition, checks the client and can upload site/ to Cloudflare Pages. Only static assets are public. No server functions, database, login, analytics or user data API.

A user chooses Copy to Clipboard on scouts.org.uk and pastes the HTML table. `app.mjs` prefers the clipboard's HTML representation and accepts literal HTML text if needed. `scout-table.mjs` uses the pinned parse5 library to build a plain JavaScript tree and extracts cell strings only; it never creates browser elements from the input or preserves links or attributes. The build uses esbuild to bundle this code once for both editions and carries the bundled libraries' licence notices. `csv.mjs` filters and projects those strings and encodes the export. See [decision 0004](decisions/0004-scouts-clipboard.md). The preview renders 50 rows at a time using textContent. A click serializes all matching rows into a local Blob download. Clear and page lifecycle handlers discard references. Data is lost on reload.

The host sees ordinary asset requests including IP addresses. The client never submits data. A compromised release, browser extensions, cloud clipboard, keyboard services and device backups are outside this boundary. Clear cannot erase system clipboard, downloads, browser history snapshots or guarantee memory erasure. For sensitive use distribute a reviewed offline copy and disconnect before opening it. Keep Cloudflare analytics, injected scripts and third-party integrations off.

[Shared verification](decisions/0003-shared-verification.md) uses development-only Playwright and a temporary loopback server. The browser checks run on synthetic inputs, with a fresh context for each edition. Only site/ ships.
