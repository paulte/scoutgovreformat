# 0004 • Import Scouts HTML locally

Accepted 2026-12-15. The source's Copy to Clipboard action produces an HTML table, not a file that users need to convert. Import that table directly instead of requiring manual conversion or a server parser.

Use pinned parse5 to read only plain text from the header and data cells. It returns plain JavaScript objects and never uses the browser DOM to interpret the clipboard. The pinned esbuild build produces the same script for the HTTP and offline editions; no CDN is involved. Keep the member records in an on-screen preview only, with local search, column selection and Clear. The offline download contains the app, not the records. The standalone builder uses the same import code. This accepts the grouped headers observed in the clipboard without imposing a fixed set of columns. Reject unsupported table shapes and bound input size. Revert the PR to restore the previous workflow.

Run parsing in a dedicated worker that can be terminated independently of the page. Bundle the worker into both editions rather than loading it remotely, and never interpolate pasted input into its source. See [spec 013](../../specs/013-untrusted-clipboard.md).
