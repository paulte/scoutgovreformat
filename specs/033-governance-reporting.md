# 033 • Governance reporting timeline

**Status:** Implemented in the hosted app. See the [synthetic timeline reference](035-governance-timeline-reference.md) and [testing strategy](041-testing-strategy.md) for evidence and limitations. Not an official Scouts decision or endorsement.

## User need and scope

Use “Governing scout membership information” as the page heading on the hosted page and in the local preview. Directly below it, credit David's Scout Membership System Tweaks Tampermonkey script and explain that the page reformats its data into a timeline. Place the privacy notice directly by the paste field so people see it before pasting.

After a volunteer pastes a Scouts clipboard table, show the governance timeline automatically once input, role links, configured rules and derived dates have been validated. A failed or replaced import must never leave stale results. No Inspect or Try sample data button, bundled demonstration records, raw table preview, Visible columns controls or Data structure panel. Retain the optional, in-memory Debug log and underlying source provenance. This is a reporting aid, not a decision to suspend a volunteer. Permits and alternate-pass requirements are out of scope.

## Rules and evaluation

Use one editable versioned JSON configuration, bundled at build time for the hosted app. Seed the 18 active legacy requirements. Validate rule IDs, required headings, operators, values and day counts; reject invalid configuration rather than displaying a successful report. Role/team exclusion lists are not used. Missing or ambiguous source columns are evidence gaps, not evidence of compliance.

Evaluate each rule against its exact source appointment. `PASS` recognizes green and black ticks; a black tick records evidence but does not make that role applicable. Lightning means met and expiring soon; determine the dated window from recorded expiry rather than the symbol. A red cross is unmet. Blank or unrecognized evidence must not become a pass. `CONTAINS` means literal case-insensitive substring in the configured column, without a special DBS status dictionary or regular expressions; the configured value controls the breadth of matching.

Applicability is role-specific. Evidence may be shared only for rules explicitly configured as person-wide (Safety and DBS disclosure); GLV and other rules remain role-specific by default. Conflicting dates or contradictory evidence stay visible for review rather than being silently inherited. A known satisfactory current disclosure that covers the applicable role prevents a duplicate DBS request reminder; future expiry alone does not establish satisfaction. Any genuine outstanding request is evaluated against its own known start, not reset by a later appointment. The configured 30-day rule is follow-up guidance, not a computed official suspension date. Use the recorded expiry, not a projected five-year date.

Calculate with explicit calendar-only as-of and source dates. Initial deadlines are role start plus configured days. The onboarding monitoring cutoff applies only to still-unmet initial requirements after the cutoff day; it never marks them complete or suppresses renewals. Report renewal separately using the expiry column. A status without a completion date cannot establish historical completion on time. Keep invalid, missing and conflicting dates in an uncoloured Needs review area.

## Timeline

Show exactly these columns, in order: Governance type, Requirement, Due Window, Single Unit, Name, Email, How far away, Explanation.

**Requirement** uses the human-readable rule ID from the bundled JSON (e.g. Volunteer Profile). Do not show a separate source-column field.

Default sort is actual due date, oldest first, with name, identity and source order as stable tie-breaks. Mark How far away as the initial ascending sort. Do not display window rank, signed day count or a separate due-date column. Sort **Due Window** by the hidden rank and **How far away** by signed whole days. Display the due date as DD/MM/YYYY on the first line of **How far away** and the relative label on the second. That filter matches either line. Keep the initially collapsed provenance disclosure in the final **Explanation** column. Every sticky header has a full-width, keyboard-operable sort control with a direction indicator and a **Filter…** dropdown beneath it. Offer the first 30 distinct values from the imported result across all pages as local, exact-match quick picks (including blank when present); show the date and relative label together. **Search…** opens a contains search across all values, including anything omitted from the bounded list. Filters combine across columns; mark active controls and reset them with Clear filters. Compare actual integers and calendar dates, not formatted labels. Reset filters and sorting on Clear or new paste.

Overdue (negative) is red. Within the month (0–31) and Within the quarter (32–92) are orange. Within half a year (93–183), Within a year (184–365) and More than a year (366 onward) are green. For zero days, the readable distance is Today and the window is Within the month. Keep textual urgency and accessible contrast; colour is not the only signal. Use a bounded page size.

Group identity by Scout Number, never name or email. Deduplicate identical actions by person, requirement, action type and date, retaining contributing appointment references. Single Unit is the shortest nonblank observed Unit for that Scout Number; break equal lengths by source order. It is a display label, not an assigned home unit. Show a confirmed unique email only; contradictory details remain reviewable.

The input, results and debug data remain local and in memory. No export, persistence, console printing or network transmission.

## Acceptance

- REPORT-1: Valid paste produces the timeline without another action in the staged HTTP app; malformed, cancelled, replaced and cleared input cannot leave an old result. Raw preview and Data structure controls are absent.
- REPORT-2: Exercise all configured rules, invalid configuration, PASS marks, literal CONTAINS, non-applicability, sharing limited to configured rules and conflicting evidence.
- REPORT-3: Test independent initial and renewal dates, the final onboarding cutoff day and the day after, leap dates, current and ambiguous DBS, and unknown dates. A late second appointment must not reset a genuine older timer. A disclosure satisfies a duplicate request on the recorded expiry day but not the day after. Consolidate repeated missing-expiry reviews for one person and preserve every contributing appointment reference. Report unlinked appointments without attributing deadlines to another person.
- REPORT-4: Test -1, 0, 31, 32, 92, 93, 183, 184, 365 and 366 days, exact headings and colour categories, integer/date ordering, per-column keyboard filtering and sorting, stable tie-breaking, and reset.
- REPORT-5: A synthetic volunteer with two roles can have an old unmet initial item outside monitoring and a shared Safety renewal still due once, with both source references. A different Scout Number using the same name remains a separate person. Conflicting contact or disclosure data do not produce a guessed result.
- REPORT-6: Tests use only synthetic records and prove output remains local, pagination bounds DOM rows and the existing worker privacy controls still hold.
