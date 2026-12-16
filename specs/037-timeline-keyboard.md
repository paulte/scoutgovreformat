# 037 • Governance timeline keyboard interaction

**Status:** Proposed acceptance contract.

## User need

Review a pasted governance timeline without using a mouse or relying on colour. Keep the report columns, typed sort, filters, pagination and local-only data boundary in [spec 033](033-governance-reporting.md).

## Acceptance

- TIMELINE-A11Y-1: One semantic column heading exposes the active sort with `aria-sort`. On import, that is How far away (oldest due date first); secondary ordering still follows spec 033. Enter or Space on a column button sorts and keeps focus on that button. A visible directional glyph distinguishes unsorted, ascending and descending states without adding symbols to accessible button names.
- TIMELINE-A11Y-2: Each native Filter dropdown has a column-specific accessible name and visible quick picks. Selecting Search opens and focuses a column-specific Search input. Active fields retain the filter value and have an emphasized border; the presentation does not rely on the highlight alone. Filtering updates the visible result count in a polite atomic live region, including zero matches. Clear filters is reachable by Tab and restores all results and the first page without changing the sort or moving focus. Its live feedback confirms the reset and omits search text.
- TIMELINE-A11Y-3: The labelled overflow area and controls have visible keyboard focus. At a narrow viewport the focused area scrolls horizontally with the arrow keys. Due Window cells identify urgency in text independently of row colour. Verify keyboard interaction on the built disconnected edition with synthetic input; automated checks do not establish VoiceOver or physical Safari behaviour.
