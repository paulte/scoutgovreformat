function dateIssue(value, field) {
  if (value === undefined || value === null || value === '')
    return 'missing-' + field
  if (
    typeof value !== 'string' ||
    value.length !== 10 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return 'invalid-' + field
  }
  const [year, month, day] = value.split('-').map(Number)
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return year >= 1 && day >= 1 && day <= monthDays[month - 1]
    ? null
    : 'invalid-' + field
}

// Compare calendar dates only. No status, clock, timezone, or source interpretation.
export function compareExpiryDate(expiry, asOf) {
  const issues = [dateIssue(expiry, 'expiry'), dateIssue(asOf, 'as-of')].filter(
    Boolean,
  )
  if (issues.length) return { relation: 'unknown', issues }
  const relation =
    asOf === expiry
      ? 'on-expiry'
      : asOf < expiry
        ? 'before-expiry'
        : 'after-expiry'
  return { relation, issues }
}
