# 0002 • Paste only, with an offline edition

Accepted 2026-12-15. The distribution choice is superseded by [decision 0009](0009-hosted-only.md); the paste-only privacy boundary still applies.

The operator must never receive personal contents from pasted tables. Reject GitHub-backed datasets, cloud sync and server processing. Keep all transformations in the tab. Offer a single downloadable HTML file with embedded code and styles restricted by CSP hashes. This costs users automatic updates in offline mode. Hashes restrict execution within the file but cannot authenticate its publisher.

Cloudflare Pages Free via Actions Direct Upload is proposed for distribution. GitHub Pages on Free would require exposing repository history. Direct Upload keeps the source private and gates publishing on tests. Published JavaScript is readable by everyone.
