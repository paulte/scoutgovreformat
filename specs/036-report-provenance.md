# 036 • Report provenance

After a successful paste, show the report’s local as-of calendar date in ISO form, exactly as passed into the timeline calculation. Distinguish imported appointment rows, total timeline entries and needs-review entries. These totals describe the entire report and do not change with sorting, filters or paging. Blank, rejected, replaced and cleared data must not retain previous report context.

Bundle the rule configuration into the hosted app at build time. Do not show a ruleset fingerprint or fetch version information at runtime.

Each cell in the last **Explanation** column has a native disclosure showing why the corresponding entry has that due date: role start date plus configured days, or the configured expiry column from pasted evidence. Supporting appointment row references are numbered from one after the recognised headers. For shared renewal evidence, an appointment reference identifies a role contributing to the entry, not necessarily the row containing the expiry cell. Show at most five references and the count of remaining references. Do not add names, emails, IDs, free-text evidence, raw rows, export or storage.

This context does not change the [timeline rule policy](033-governance-reporting.md), sort/filter semantics, or eligibility. Verify metadata and disclosure in the staged hosted app on an invented paste; test the fixed date, stable totals across filtering, clearing and rejecting data, and bounds on source references.
