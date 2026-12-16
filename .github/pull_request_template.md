## Spec and acceptance IDs

## Test results and browser evidence

- Changed user journeys: link acceptance IDs to tests for the happy path and relevant failure or recovery path. Name editions/browsers, or say no user journey changed.
- Link actual CI or manual evidence, and record any uncovered journey under its open debt ID. See [testing strategy](../specs/041-testing-strategy.md).

## Review evidence for the current commit

- Head SHA and Sourcery review or check link:
- Inline findings: link each reply posted on this PR, or state that the completed review had no findings. Mark genuine unresolved items separately.
- After fixes: link fresh required checks and record the review outcome on the new head.
- If Sourcery is pending, skipped or unavailable, say so explicitly. Don't report that review as passed or the PR as review-complete.

## Architecture and decision changes

## Technical debt validation

- Which debt entries does this PR close, clarify or add? List IDs, or say “No related debt.”
- What evidence supports the outcome? Close an entry only if its closure test passed.
- What remains open, and what evidence would close it?

## Cost and data exposure
