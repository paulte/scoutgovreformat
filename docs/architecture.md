# Architecture

GitHub stores code, specifications, decisions and tests. Actions builds the offline edition, checks the client and can upload site/ to Cloudflare Pages. Only static assets are public. No server functions, database, login, analytics or user data API.

A user pastes into a textarea. app.mjs reads text on Inspect and clears the textarea. csv.mjs parses strings, filters all source columns and projects selected columns. The preview renders 50 rows at a time using textContent. A click serializes all matching rows into a local Blob download. Clear and page lifecycle handlers discard references. Data is lost on reload.

The host sees ordinary asset requests including IP addresses. The client never submits data. A compromised release, browser extensions, cloud clipboard, keyboard services and device backups are outside this boundary. Clear cannot erase system clipboard, downloads, browser history snapshots or guarantee memory erasure. For sensitive use distribute a reviewed offline copy and disconnect before opening it. Keep Cloudflare analytics, injected scripts and third-party integrations off.

[Shared verification](decisions/0003-shared-verification.md) uses development-only Playwright and a temporary loopback server. The browser checks run on synthetic inputs, with a fresh context for each edition. Only site/ ships.
