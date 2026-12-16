# 012 • Inspect pasted Scouts data

## User need

Users copy a table on scouts.org.uk and paste it into this app. The app checks the paste automatically before showing a preview. A grouped header such as Welcome Activities is not a column header and must not become data.

## Scope and example

Validate a single HTML table from the clipboard, not an individual's eligibility or training status. For example, a report can start with the Welcome Activities, Learning and DBS group labels, then a row with Name, Role, Number and Start Date, followed by member rows. The group row is ignored. Extra export columns, leading zeros and empty data cells remain intact. The preview stays local.

## Acceptance criteria

- INSPECT-1: Pasting starts one cancellable worker inspection immediately in either Debug mode. Keep focus in the paste field; announce progress and results without showing rows until validation passes. A new paste, Clear, or page navigation cancels stale work. Typing text into the field does not parse it; paste literal HTML from the clipboard instead. The synthetic sample still runs directly.
- INSPECT-2: Find the real column header by Name, Role, Number and Start Date (ignoring case, column order and repeated whitespace). Ignore decorative/grouped headers and copy annotations that sit outside the cells. Reject a header span that crosses into the body. Without a header section, look for the first matching row within the first 12 table rows. Preserve the order of additional columns.
- INSPECT-3: A valid paste shows a row and column count, then unlocks the preview. Empty input, a non-HTML paste, a missing/duplicate/blank header, no data rows, or inconsistent/merged data cells show a structural error rather than a preview. Do not include personal values in errors.
- INSPECT-4: Keep the single-row fixture for boundary tests. In the larger synthetic table, retain all 79 role rows across 36 columns, including repeated membership numbers and empty cells. Test the paste-only workflow in the required browser suite over HTTP and in disconnected mode. Do not persist or send paste content.

## Assumptions and open questions

The membership export uses English labels for those four core fields. Other localisations or renamed fields are not yet supported. The checked-in regression fixtures recreate the 36-column grouped shape with invented data. Future semantic validation, other export schemas and hosted preview validation are out of scope. See [Scouts clipboard import](011-scouts-clipboard.md) and [privacy](002-privacy.md).
