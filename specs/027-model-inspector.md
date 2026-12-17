# 027 • Inspect the structure of an imported snapshot

A reviewer needs to trace [model 014](014-scouts-input-model.md) back to the source without exporting records. Assume source row numbers start at one after the headings. This read-only view is independent of preview filters and the debug log.

- VIEW-1 After the paste is validated, expand Data structure and choose a source row. Show original identity and appointment observations. Move among role rows of the same literal membership number. Keep blank numbers unlinked. Example: 007 has two roles, 7 has a separate role.
- VIEW-2 Show the selected row’s checklist, learning marks, DBS evidence, missing states and unmapped source fields. Keep invalid and unknown values visible. Never infer a compliance decision.
- VIEW-3 Surface issue codes as readable descriptions with affected fields and source rows. Navigate to affected rows. Preserve competing observations. Render one observation at a time with bounded lists.
- VIEW-4 Render imported values as inert text. Clear the inspector on replacement, Clear and navigation. Exercise HTTP and disconnected builds with synthetic data and debug disabled. No persistence, telemetry or export.

See the [outstanding questions](../docs/debt.md#outstanding-questions) for unresolved checklist semantics.

## Example and verification

Given two fictional source rows with Number `007` and `007`, roles Leader and Trustee, and only the first name matching the preview search, row 1 still displays its original spaces. Next role shows the hidden Trustee row. If Safety is blank and its expiry column is absent, show Blank and Expiry Not supplied. Omit expiry for topics without expiry fields.

Status: Implemented. VIEW-1 through VIEW-4 are covered by model tests and the local HTTP and disconnected Chromium journeys in the shared suite.
