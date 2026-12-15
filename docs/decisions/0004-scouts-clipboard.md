# 0004 • Import Scouts HTML locally

Accepted 2026-12-15. The source's Copy to Clipboard action produces an HTML table, not a required CSV export. Import that table directly instead of requiring manual conversion or a server parser.

Use pinned parse5 to read only plain text from the header and data cells. It returns plain JavaScript objects and never uses the browser DOM to interpret the clipboard. The pinned esbuild build produces the same script for the HTTP and offline editions; no CDN is involved. Keep CSV as an export format and retain existing local-only search, projection and clear behavior. The standalone builder uses the same import code. This accepts the grouped headers observed in the clipboard without imposing a fixed set of columns. Reject unsupported table shapes and bound input size. Revert the PR to restore the earlier CSV-input workflow.
