# 002 • Personal information

Required. The operator must never receive pasted data. This overrides any feature request that implies uploading input. Only use synthetic data during testing and support.

- PRIV-1 Paste manually. The application sends no contents, queries, counts or diagnostics to the network. No analytics, remote resources, storage APIs or data in URLs. Use text nodes for every displayed value. Errors describe structure only. Never attach pasted HTML nodes to the page; extract source cell text from a plain JavaScript parse tree and render as text.
- PRIV-2 Offer a self-contained download that works disconnected. Disable remote connections and form submissions in both editions.
- PRIV-3 Clear removes staged paste, input, filter, table, column labels and references to rows. Clear on page exit and restoration. Export requires explicit action.

Before public release, use a unique synthetic marker. Inspect network requests and browser storage while pasting, filtering, exporting and clearing. Confirm no marker outside the page and requested download. Repeat disconnected with the standalone edition. Verify back navigation and malicious-looking HTML rendered as plain text. Never request real examples.
