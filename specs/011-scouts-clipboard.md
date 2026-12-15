# 011 • Import the Scouts clipboard table

The user wants to copy the table from scouts.org.uk without converting it to CSV. The input is one HTML table; the optional download is still CSV. No access, account or connection to Scouts is required by this app.

- SCOUT-1 Show the Scouts **Copy to Clipboard** → **Paste your Scouts table** steps. Accept clipboard `text/html` and a plain-text paste containing literal HTML.
- SCOUT-2 Use the last header row as column names, retaining cell order, blank cells and leading zeros. Earlier grouped labels are not data. Reject missing headers, merged data cells, multiple tables and inconsistent row widths with a structural error.
- SCOUT-3 Keep search, column projection, export and Clear. No source markup, links, images, events or scripts become part of the page. Both editions work without sending or storing the paste.
- SCOUT-4 Reject input above 12 Mi UTF-16 code units or above 250,000 header-and-data cells. Oversize imports prompt the user to copy a smaller selection.

Example: a grouped header above Number and Name, with a linked name and a value of 007, becomes Number and Name plus the row's text; the link is not retained.

Assume English labels may vary and that the copied table has a real header; no fixed schema is imposed. Plain spreadsheet TSV, multiple independent tables, external resources and domain-specific governance calculations are outside this increment. Browser formats beyond the tested Chromium paths and live hosted headers remain unverified. Evidence: the shared required browser tests use synthetic inputs in both editions.
