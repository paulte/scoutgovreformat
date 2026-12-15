# 013 • Treat clipboard content as untrusted

## Need and scope

A copied membership table may contain deliberately malformed HTML, executable markup, remote resource URLs, deceptive headings or oversized data. The user must be able to inspect a genuine table without giving pasted content the ability to execute, send data, or lock the page. Both editions share the same implementation. No member-data export is available.

## Acceptance criteria

- SAFE-1 Treat all clipboard and literal input as untrusted. Parse it into ordinary JavaScript data in a dedicated worker. Only text can be displayed. Pasted scripts, resource URLs, event handlers, forms and active elements are never loaded, followed, executed or mounted.
- SAFE-2 Fail closed on unsupported structure, control characters that can disguise a column heading, and inputs exceeding the documented text, cell, node, column or individual-field limits. Stop parsing after ten seconds and leave no preview. Keep Clear usable while parsing.
- SAFE-3 Clear, a replacement paste and page navigation terminate the worker and drop its pending result. Errors describe the problem without reproducing private cell values or exposing internal errors.
- SAFE-4 Use only the trusted built-in worker source for the worker URL, not text from the paste. Both editions deny network connections and frames. The offline download contains the application only.

Example: a link with visible name text can appear as plain text. Its address, any attached event handlers and an image embedded nearby must not survive into the preview. Excessively large input is rejected even when it contains no useful table cells.

Assumptions: a modern browser with Web Worker support. Hosted response-header verification remains D2. Device-specific responsiveness, browser extensions, the operating system clipboard and browser-process vulnerabilities are outside this feature's guarantees. Required browser tests use synthetic inputs only.
