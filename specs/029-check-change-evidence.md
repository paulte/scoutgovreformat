# 029 • Evidence for changes to checks

A maintainer needs to distinguish improving a check from merely making it green. For example, deleting a negative test can make a PR pass even though the failure it protected against is still possible.

Scope: first-party Git changes. Use the report as a review aid, not a required policy decision, permission, or test of deployed rules. Assume the base and candidate commits are available locally and share history. A path list cannot prove a change is safe; repository settings are not represented in the diff.

| ID      | Acceptance                                                                                                                                                                                               |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CHECK-1 | Given base and head revisions, list known assurance paths added, changed, deleted or renamed on the PR side, without changing the checkout.                                                              |
| CHECK-2 | An invalid comparison fails visibly; an empty list says unlisted paths still require review.                                                                                                             |
| CHECK-3 | An assurance reduction records intent, what stops being detected, replacement evidence or remaining debt, and an applicable negative test; trust-boundary changes still require exact-head owner review. |

This does not decide which settings or tests to change. Future path coverage may be expanded with evidence; no automatic classification of semantic weakening is planned. See the [review guide](../docs/check-change-review.md).
