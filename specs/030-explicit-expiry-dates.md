# 030 • Compare expiry with an explicit calendar date

A reviewer needs the same relative date result for the same Scout expiry evidence, regardless of the machine, time zone, or day the comparison runs. This is a date comparison contract for future features, not a determination of compliance, applicability, or whether the expiry day itself is valid.

## Contract

- Provide two explicit inputs: a normalized expiry date and the caller-selected as-of date. Each must be a real proleptic Gregorian date in canonical `YYYY-MM-DD` form, with year 0001–9999. Do not parse displayed text, read the machine clock, infer an as-of date from reported day counts, or convert a timestamp into a date.
- The result is relative to expiry: `before-expiry`, `on-expiry`, or `after-expiry`. If either input is missing (omitted, null, or empty) or invalid, return `unknown` with the reason for each unusable input. Whitespace, raw day/month/year strings and timestamps are not normalized inputs.
- A future caller may use the normalized date only once the source and its context are established. Conflicting or unconfirmed expiry evidence stays unresolved. Preserve the original rows, marks, dates and reported day counts; do not overwrite them or apply the rule to DBS or Disclosure. Existing [role-level learning decisions](026-role-learning-decisions.md) and the inspector are unchanged.

For example, against expiry `2028-02-29`, as-of `2028-02-28`, `2028-02-29`, and `2028-03-01` yield before, on, and after respectively. None is a status label. `2027-02-29` is invalid even if the source supplies it.

| ID     | Acceptance criterion                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DATE-1 | The comparator preserves the three outcomes, including across day, month, and year boundaries. It emits no compliance judgment.                             |
| DATE-2 | It rejects noncanonical or impossible values (including non-leap centuries), distinguishes missing from invalid for either input, and has no as-of default. |
| DATE-3 | The same inputs produce the same results under different time zones, including when accessing the ambient clock would throw.                                |

## Open decisions

A consuming feature must specify who supplies the as-of date, whether any policy treats expiry day as the final valid day or the first invalid day, how to surface date conflicts, and whether there is a warning window. No policy is implied by day ordering. This increment is a pure helper with synthetic tests, no UI, data flow or release change. See the [source model](014-scouts-input-model.md) for what is and is not captured in the snapshot.
