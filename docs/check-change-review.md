# Review a change to checks

Run `node scripts/check-change-report.mjs origin/main HEAD` on the candidate, using locally available refs. It compares committed changes on the PR side since the merge base. Uncommitted edits and live settings are not inspected. The command is read-only and never grants merge permission.

For relevant changes, include in the PR:

- What changed: assertions, limits, exclusions, required status, permissions, or exact-head review.
- Whether protection was reduced and why. Name the behavior that would no longer be detected.
- Replacement evidence, including a synthetic negative case for checks that should reject bad input; otherwise update the appropriate debt entry with the remaining gap.
- Required independent review on the current head for trust-boundary changes.

Example: if changing an input cap, keep fixtures tied to the documented values and show the below-cap acceptance and above-cap rejection. A passing test that recycles the changing cap as its only expected value does not prove the old capability.

The path report flags likely review areas, not every relevant change. Review settings such as requirements and approval separately. See [spec 029](../specs/029-check-change-evidence.md).
