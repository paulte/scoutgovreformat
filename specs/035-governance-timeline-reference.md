# 035 • Governance timeline reference case

The [timeline spec](033-governance-reporting.md) defines the rules. This reference fixes the calendar at **1 January 2026** and independently records the correct result for a synthetic clipboard paste. None of the membership data is real. Do not regenerate the expected rows from the app when changing code.

- **REF-1:** Two identical names with different Scout Numbers produce two rows, in Number order when all sort keys tie. Both appointments started 1 December; adding 30 days lands on 31 December (−1, red). Cameron’s 2 December appointment is due 1 January (0, orange). Cameron’s old unmet declaration is beyond 400 days and is not a timeline row.
- **REF-2:** Cameron’s two roles share one Safety renewal for 3 April (+92, orange) and one DBS renewal for 3 July (+183, green). Each renewal retains both role rows as evidence. Rowan is the shorter unit. The satisfactory disclosure avoids a duplicate request.
- **REF-3:** Unknown disclosure despite future expiry, an impossible expiry date and two contradictory expiry dates stay in Needs review, not the dated timeline. Tests assert the recorded source rows.
- **REF-4:** The staged HTTP app renders the exact rows and headings immediately on paste, including readable due windows and distinct background colours. The final Explanation column contains the initially collapsed disclosure. Check the two visible due-date lines, the underlying numeric ordering for Due Window and How far away, and filtering by either date line without further requests or exposing input in the paste area.
