# 0004 • Import Scouts HTML locally

Accepted 2026-12-15. The source's Copy to Clipboard action produces an HTML table, not a required CSV export. Import that table directly instead of requiring manual conversion or a server parser.

Use the browser's detached template to read only plain text from the header and data cells. Never mount parsed nodes. Keep CSV as an export format and retain existing local-only search, projection and clear behavior. The standalone builder uses the same import code. This accepts the grouped headers observed in the clipboard without imposing a fixed set of columns. Reject unsupported table shapes and bound input size. Revert the PR to restore the earlier CSV-input workflow.
