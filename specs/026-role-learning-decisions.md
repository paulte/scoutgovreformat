# 026 • Interpret learning evidence conservatively by role

A governance reviewer needs to distinguish an observed pass for an applicable learning requirement from a pass recorded on a different role, an exemption, or incomplete evidence. A future summary must not present one as another. This increment defines and tests the rule as a pure function over the [clipboard snapshot](014-scouts-input-model.md). It makes no UI, storage, or network change.

## Decision table

Use the selected source row and the exact learning topic from that row. Use the first matching rule:

| Observed condition                                                                                                          | Decision         | Counts as a met requirement |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------- |
| Unknown source row, or a topic outside the confirmed learning legend                                                        | `unknown`        | No                          |
| Unlinked row, repeated role key, competing identity, or conflicting or malformed date/day values for this topic on this row | `review-needed`  | No                          |
| ✅, a recorded pass that applies to this role                                                                               | `met`            | Yes                         |
| ✔, a recorded pass that does not apply to this role                                                                         | `not-applicable` | No                          |
| ❌, the source reports the required learning not met and overdue                                                            | `overdue`        | No                          |
| ⚡, the source reports expiring soon but does not establish pass or applicability                                           | `expiring-soon`  | No                          |
| Absent, blank, unrecognised, or otherwise indeterminate                                                                     | `unknown`        | No                          |

The rule takes a real snapshot and source row ID, not an appointment ID or a person object. It consults the snapshot's issue codes rather than guessing from dates. Conflicting topic values include the expiry date or expiry day count, not merely different applicability marks on distinct roles. Preserve the source evidence and issue references alongside the decision; the function must not change the snapshot. Only `met` can count as another component's positive result for this requirement and this role. It does not certify a person's overall compliance or whether a requirement is still met today.

Example: one fictional volunteer can have ✅ for Safety as a section team member and a blank for Safety as a trustee. The decisions are `met` and `unknown`, respectively. If both observations instead have inconsistent reported Safety expiry dates, both need review; do not choose the later date.

## Acceptance criteria

- LEARN-1: Assert every table outcome for known marks, presentation selectors, unknown text, blank or absent input; preserve the underlying mark and timing.
- LEARN-2: Assert no pass is inherited between people, roles or topics; only exact role-and-topic evidence is used. Do not classify DBS, Disclosure or other checklists with the learning legend.
- LEARN-3: Assert conflicts, duplicate role keys, competing identity and missing identity never yield a pass. Preserve evidence dates, original strings, and issue row references; do not reinterpret dates or mutate input.

## Assumptions and open decisions

The confirmed learning legend is the only authority for this increment. The row references and issues are supplied by spec 014. Missing evidence does not establish applicability. Before any broader summary, verify source meanings for checklist and disclosure, agree whether and how valid dates should be used with an explicit evaluation date, and agree how issues should be displayed. Only synthetic examples are permitted in tests.
