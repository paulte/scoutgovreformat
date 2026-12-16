# 011 • Import the Scouts clipboard table

The user wants to copy the table from scouts.org.uk directly from the clipboard. The input is one HTML table, and the result is an on-screen preview. No access, account or connection to Scouts is required by this app.

- SCOUT-1 Show the preparation and paste steps in order: open the linked Tampermonkey script page (first-time setup only), sign in at the linked scouts.org.uk site, open **My Membership**, click **Role Report**, select the seven additional report options listed below, select a unit and choose **Run Report**, wait for it to finish, choose **Copy to Clipboard**, then paste into **Paste your data here** to display the timeline automatically. Show a clear privacy notice by the paste field and associate it with the field for assistive technology: pasted data stays in the browser tab and is not sent anywhere. In the web edition the two setup links open only on user action in a separate tab and do not share referrer information. In the disconnected edition show the same instructions as plain text, without links. Accept clipboard `text/html` and a plain-text paste containing literal HTML.
- SCOUT-2 A paste starts validation automatically before any rows are displayed. Identify the real header by **Name, Role, Number and Start Date**, regardless of order or an extra group banner. Preserve other column names, cell order, blank data cells and leading zeros. Reject blank or duplicate column names. Reject missing headers, merged data cells, multiple tables and inconsistent row widths with a structural error. If required columns are missing, say the pasted report is missing required information, use **Missing column(s):** to list their names, and ask users to check all seven listed options on scouts.org.uk, click **Run Report** again, then copy and paste the whole table.
- SCOUT-3 Keep search, visible-column selection and Clear. No source markup, links, images, events or scripts become part of the page. Both editions work without sending or storing the paste.
- SCOUT-4 Reject input above 12 Mi UTF-16 code units, 250,000 cells, 100 columns or 16,384 code units per cell. Bound parser work and stop after ten seconds. Oversize imports prompt the user to copy a smaller selection.
- SCOUT-5 Do not provide a download or export of member records. The standalone download contains the app alone.

List these additional report options in order:

- Read Detailed learning
- Read disclosure information
- Use calendar for expired
- Show expiry dates
- Show DBS status
- Use colour
- Show days to expiry

Example: a grouped header above the real header, with a linked name and a Number value of 007, becomes the column names plus the row's text; the link is not retained.

Assume the four core headers appear with English labels (ignore case or extra whitespace when recognising them). Extra columns are accepted. For tables without a header section, look for the real headers within the first 12 rows. This validates the export's structure, not the correctness of an individual's data. Plain spreadsheet TSV, multiple independent tables, external resources and domain-specific governance calculations are outside this increment. Browser formats beyond the tested Chromium paths and live hosted headers remain unverified. Evidence: the shared required browser tests use synthetic inputs in both editions.

See [spec 012](012-inspect-pasted-data.md) for the automatic validation and acceptance checks.

[Spec 013](013-untrusted-clipboard.md) defines the additional safeguards for untrusted content.
