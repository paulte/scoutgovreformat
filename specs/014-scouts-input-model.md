# 014 • Model a Scouts clipboard snapshot

This input contract builds the in-memory snapshot after Inspect validates the table. It does not decide compliance.

## Why

A clipboard table is a flat list of role observations. A volunteer can have several roles, more than one role can start on the same date, and one row can carry both role-specific fields and facts about that volunteer. We need to retain the individual observations before deriving any person- or role-level result.

## Import rules

- Treat the input as one snapshot. Identify columns by their headings after structural validation in [Inspect](012-inspect-pasted-data.md). Allow reordering and extra columns. Keep original cell strings and the source data-row ordinal. In each row observation, identity and appointment text carry the original string and an `absent`, `blank` or `present` state.
- Use **Number** as the person key. Trim surrounding whitespace in the key only; preserve leading zeroes and never cast to a number. Name and email are display/contact values, not matching keys. Do not guess the person if the Number is absent; retain the row as unlinked with a data issue.
- One data row produces one role observation with its own source-row key. Keep Role, Unit, Team, Status, Start Date and Days together. Do not use the role title, start date, or even the combination of Number + Unit + Team + Role + Start Date as a unique appointment ID: the same combination can appear with different status. Preserve both and flag it for review.
- In learning columns, ✅ records a pass and the requirement applies to this role; ✔ records a pass but the requirement does not apply to this role. ❌ means the requirement is not met and is overdue. ⚡ means the source reports expiring soon; do not infer a pass, whether the role requires it, or the number of days in that window from the symbol alone. Store result, applicability and source-reported timing separately for each source row. Preserve the original mark, including its text or emoji presentation. Do not apply the learning legend to vetting or role checklists without evidence.
- Preserve unrecognised flags, incomplete fields and competing values instead of manufacturing a result. Blank and the literal missing placeholder are **unknown/unrecorded**, not false, not an exemption and not permission to inherit a result from a different role. Treat source dates as calendar dates, not UTC timestamps; parse only valid day/month/year input and preserve invalid strings as an issue.
- Keep source Days and expiry day counts as reported. Do not substitute today's date, determine the report date from one column, or let a derived number overwrite a source date. Pass an explicit evaluation date to any future calculation; see the [calendar date comparison contract](030-explicit-expiry-dates.md). This model does not calculate overdue or eligibility.
- Keep the snapshot and its issues in memory; clear them with the same lifecycle as the preview. No logging, persistence, analytics, or transmission of row and issue content. Tests, docs and fixtures use invented data only.

## Column map

| Scope | Columns | Handling |
| --- | --- | --- |
| Person identity | Number, Name, Email | Only Number groups records. Keep every observed name/address and flag competing nonblank values. Keep per-row identity observations even on unlinked rows. Distinct nonblank strings, including differences in surrounding whitespace, are competing observations; blank is not a contradiction. |
| Role/appointment observation | Role, Unit, Team, Status, Start Date, Days | Belong to the source role row; dates can coincide or differ. |
| Row-level checklist or applicability | Declaration, Profile, References, CE Check, Welcome, Growing Roots Learning, Trustee Check, Disclosure | Keep on the row even if values repeat. A profile, reference or disclosure may describe a shared fact, but a row's checklist is not proof it applies to all roles. Keep Disclosure distinct from DBS. |
| Shared evidence, with row-level display | Creating Inclusion, Data Protection in Scouts, Who We Are and What We Do; Safeguarding, Safeguarding Expiry, Safeguarding Expiry Days; Safety, Safety Expiry, Safety Expiry Days; First Response, First Response Expiry, First Response Expiry Days; Delivering a Great Programme, Being a Trustee in Scouts, Leading Scout Volunteers; DBS, DBS Expiry, DBS Days, DBS Status | Index evidence by person and topic, retaining a link to each source role row. Repeated dates can be surfaced as a shared candidate, but scope, completion marks and status remain role-context observations. Keep disclosure status text and expiry separate. Do not infer compliance or resolve conflicts by choosing the latest date. |

This classification separates what is recorded about a volunteer from whether an appointment requires it. See Scouts' [role-change guidance](https://www.scouts.org.uk/por/16-adult-roles/162-volunteers-joining-a-new-team-or-changing-role-within-a-team/) and [learning rules](https://www.scouts.org.uk/por/16-adult-roles/165-learning-for-volunteers/). The clipboard layout does not by itself prove the organisation's storage model.

## Proposed in-memory model

- **Snapshot**: stable column mapping, source rows, people keyed by membership number, unlinked role observations and data issues.
- **Person**: membership number, observed identity values and references to roles and evidence. Identical observations can share a value for display without deleting their source references.
- **Role observation**: source-row key, appointment context, checklist and the evidence statements shown on that row. It is not an upstream appointment ID.
- **Evidence observation**: person number, topic, source-row key, optional recorded date/day count, raw flag or status text, and whether the data was missing or unrecognised.
- **Issue**: a stable code, source-row references and affected fields. Report conflicts or missing keys locally; preserve originals.

For example, a fictional member with a section role and a trustee role can have two different start dates, the same Safety expiry with ✅ on one role and ✔ on the other. Both are a pass; only the first applies to the role. The original marks and two role observations remain distinct.

## Acceptance criteria for implementation

- MODEL-1 Group only by the literal membership number after outer trim. Keep leading zeroes, keep different people with the same name, and leave rows without a Number unlinked.
- MODEL-2 Keep distinct role rows even when appointment labels and start dates are identical. Preserve source order, role dates and differing statuses.
- MODEL-3 Preserve each original learning mark and map only the verified marks to independent result, applicability and source timing values. Keep explicit missing values, unrecognised marks, competing evidence and their row provenance. Shared dates do not imply shared applicability. Preserve all date/Days inputs when their interpretations disagree.
- MODEL-4 Cover synthetic multi-role, same-name/different-ID, repeated key/different-status, absent-vs-blank-vs-present, exact identity text, conflicting flag, invalid date and unknown-column cases. No input data leaves the tab or survives Clear.

## Open decisions before interpreting evidence

1. Do role checklist or disclosure columns use the same marks with the same meanings? Until verified, leave those raw; do not apply the learning legend outside its confirmed scope.
2. Which blank checklist cells mean not required, unavailable, or not recorded? Use a versioned role-requirements source, not a rule inferred from one sample.
3. Is there an upstream appointment identifier or report as-of date available? If not, keep rows distinct and require an explicit date for future calculations.
