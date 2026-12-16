# 002 • Personal information

Required. The operator must never receive pasted data. This overrides any feature request that implies uploading input. Only use synthetic data during testing and support.

- PRIV-1 Paste manually. The application sends no contents, queries, counts or diagnostics to the network. No analytics, remote resources, storage APIs or data in URLs. Use text nodes for every displayed value. Errors describe structure only. Never attach pasted HTML nodes to the page; extract source cell text from a plain JavaScript parse tree in a cancellable worker and render as text.
- PRIV-2 Offer a self-contained download that works disconnected. Disable remote connections and form submissions in both editions.
- PRIV-3 Clear removes staged paste, input, filter, table, column labels and references to rows. Clear on page exit and restoration. No download or export of pasted records is provided.

Before public release, use a unique synthetic marker. Inspect network requests and browser storage while pasting, filtering and clearing. Confirm no marker outside the page. Repeat disconnected with the standalone edition. Verify back navigation and malicious-looking HTML rendered as plain text. Never request real examples.

See [spec 013](013-untrusted-clipboard.md) for parser limits and hostile-input checks.

- PRIV-4 Keep inspection diagnostics off by default. Only the fixed events, counts, and limited on-screen labels in [spec 023](023-inspection-debug.md) may appear in the temporary debug log. Clear and navigation disable it and erase the log; turning it off, replacing the input or rejecting it erases earlier source details.
