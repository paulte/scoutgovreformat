# 0006 • Opt-in inspection diagnostics

Accepted 2026-12-15

Users need to distinguish receiving a paste from validating a table and building a usable model. Console dumps, persistent logs and remote telemetry risk exposing personal information. Keep a bounded, visible log in the page only, off by default. Use UTC and fixed INFO messages for actions and confirmed results. Timestamps record when the UI reports each event. Worker results arrive together. The final success line is the end-to-end processing time; it follows the import summary and excludes failed or cancelled imports.

Keep validation independent of the toggle. Always verify row linkage in the worker before publishing a snapshot. A structural success says nothing about training or eligibility. Limit the log to 50 entries and erase it on disable, Clear or navigation. Users must reproduce a problem with debug enabled, preferably using synthetic data. Never ask for a screenshot containing a real preview.

See [spec 023](../../specs/023-inspection-debug.md).
