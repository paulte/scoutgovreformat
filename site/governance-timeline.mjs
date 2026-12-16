import config from './governance-rules.json' with { type: 'json' }
import { compareExpiryDate } from './expiry-dates.mjs'

export const rules = Object.freeze(config.map(Object.freeze))
const DAY = 86400000
const nonempty = (v) => typeof v === 'string' && Boolean(v.trim())
const normal = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase()
const unique = (values) => [...new Set(values)]
export function validateRules(input) {
  if (!Array.isArray(input) || !input.length) throw new Error('Missing rules')
  const ids = new Set()
  for (const r of input) {
    if (
      !nonempty(r.id) ||
      ids.has(normal(r.id)) ||
      !nonempty(r.column) ||
      !Number.isInteger(r.days) ||
      r.days < 1 ||
      r.days > 10000 ||
      !['PASS', 'CONTAINS'].includes(r.logic) ||
      (r.logic === 'CONTAINS' && !nonempty(r.value)) ||
      (r.expiry !== undefined && !nonempty(r.expiry)) ||
      (r.shared !== undefined && typeof r.shared !== 'boolean') ||
      (r.governForDays !== undefined &&
        (!Number.isInteger(r.governForDays) ||
          r.governForDays < r.days ||
          r.governForDays > 10000))
    )
      throw new Error('Invalid rule')
    ids.add(normal(r.id))
  }
}
export function classifyWindow(days) {
  return days < 0
    ? { rank: 0, label: 'Overdue', color: 'red' }
    : days <= 31
      ? { rank: 1, label: 'Within the month', color: 'orange' }
      : days <= 92
        ? { rank: 2, label: 'Within the quarter', color: 'orange' }
        : days <= 183
          ? { rank: 3, label: 'Within half a year', color: 'green' }
          : days <= 365
            ? { rank: 4, label: 'Within a year', color: 'green' }
            : { rank: 5, label: 'More than a year', color: 'green' }
}
const valid = (s) => compareExpiryDate(s, s).relation !== 'unknown'
const stamp = (s) => Date.parse(s + 'T00:00:00Z')
function expiry(value) {
  const parts = /^(\d\d?)\/(\d\d?)\/(\d{4})$/.exec(value.trim())
  const iso = parts
    ? parts[3] +
      '-' +
      parts[2].padStart(2, '0') +
      '-' +
      parts[1].padStart(2, '0')
    : value.trim()
  return valid(iso) ? iso : null
}
function mark(text) {
  const v = text.trim().replace(/[\uFE0E\uFE0F]/g, '')
  if (v === '✔') return 'not-required'
  if (v === '✅' || v === '⚡') return 'met'
  if (v === '❌') return 'unmet'
  return 'unknown'
}
export function buildTimeline(snapshot, asOf, input = rules) {
  validateRules(input)
  if (!valid(asOf)) throw new Error('Invalid reporting date')
  const now = stamp(asOf)
  const output = new Map(),
    review = new Map(),
    byNumber = new Map()
  const columns = new Map()
  for (const [i, col] of snapshot.source.columns.entries()) {
    const key = normal(col)
    columns.set(key, columns.has(key) ? -1 : i)
  }
  const get = (role, col) =>
    snapshot.source.rows[role.rowId - 1]?.[columns.get(normal(col))] ?? ''
  for (const role of snapshot.roles) {
    if (!role.number) continue
    if (!byNumber.has(role.number)) byNumber.set(role.number, [])
    byNumber.get(role.number).push(role)
  }
  for (const [number, roles] of byNumber) {
    const names = unique(
      roles.map((r) => (r.name.raw ?? '').trim()).filter(Boolean),
    )
    const email = unique(
      roles.map((r) => (r.email.raw ?? '').trim()).filter(Boolean),
    )
    const unit = roles.reduce((best, r) => {
      const next = (r.unit.raw ?? '').trim()
      return next && (!best || next.length < best.length) ? next : best
    }, '')
    const base = {
      number,
      name: names.length === 1 ? names[0] : '',
      email: email.length === 1 ? email[0] : '',
      unit,
    }
    function addReview(requirement, reason, sourceRows) {
      const key = JSON.stringify([number, requirement, reason])
      const entry = review.get(key)
      if (!entry)
        review.set(key, {
          ...base,
          requirement,
          reason,
          sourceRows: [...sourceRows],
        })
      else for (const id of sourceRows) entry.sourceRows.push(id)
    }
    if (names.length !== 1 || email.length > 1)
      addReview(
        'Identity',
        'Missing or conflicting name, or conflicting email.',
        roles.map((r) => r.rowId),
      )
    function add(r, role, kind, date) {
      if (!valid(date)) {
        addReview(r.id, 'Missing or invalid due date.', [role.rowId])
        return
      }
      const days = (stamp(date) - now) / DAY
      const window = classifyWindow(days)
      const key = JSON.stringify([number, r.id, kind, date])
      const row = output.get(key)
      if (row) row.sourceRows.push(role.rowId)
      else
        output.set(key, {
          ...base,
          requirement: r.id,
          sourceColumn: kind === 'Renewal' ? r.expiry : r.column,
          kind,
          date,
          days,
          window,
          distance:
            days === 0
              ? 'Today'
              : Math.abs(days) +
                (Math.abs(days) === 1 ? ' day' : ' days') +
                (days < 0 ? ' ago' : ' away'),
          sourceRows: [role.rowId],
          basis:
            kind === 'Initial'
              ? 'Role start date + ' + r.days + ' days'
              : r.expiry + ' from the pasted evidence',
        })
    }
    const dbs = roles.map((role) => ({
      status: mark(get(role, 'Disclosure')),
      date: expiry(get(role, 'DBS Expiry')),
    }))
    const dates = unique(
      dbs
        .filter((x) => x.status === 'met' || x.status === 'not-required')
        .map((x) => x.date)
        .filter(Boolean),
    )
    const validDBS =
      dates.length === 1 &&
      dates[0] >= asOf &&
      !dbs.some((x) => x.status === 'unmet') &&
      dbs.some((x) => x.status === 'met')
    for (const r of input) {
      if (!(columns.get(normal(r.column)) >= 0)) continue
      const evidence = roles.map((role) => ({
        role,
        status: mark(
          get(
            role,
            r.logic === 'CONTAINS' && r.id === 'DBS request'
              ? 'Disclosure'
              : r.column,
          ),
        ),
        date: r.expiry ? expiry(get(role, r.expiry)) : null,
      }))
      const sharedDates = r.shared
        ? unique(
            evidence
              .filter((e) => e.status === 'met' || e.status === 'not-required')
              .map((e) => e.date)
              .filter(Boolean),
          )
        : []
      const sharedConflict =
        r.shared &&
        (sharedDates.length > 1 ||
          (evidence.some((e) => e.status === 'met') &&
            evidence.some((e) => e.status === 'unmet')))
      for (const { role, status, date } of evidence) {
        if (status === 'not-required') continue
        if (sharedConflict && (status === 'met' || status === 'unmet')) {
          addReview(r.id, 'Conflicting evidence across roles.', [role.rowId])
          continue
        }
        if (r.logic === 'CONTAINS') {
          const source = get(role, r.column)
          if (
            normal(source).includes(normal(r.value)) ||
            (r.id === 'DBS request' && validDBS)
          )
            continue
          if (r.id === 'DBS request' && status === 'unknown') {
            addReview(r.id, 'Applicability could not be established.', [
              role.rowId,
            ])
            continue
          }
        } else if (status === 'met') {
          if (r.expiry) add(r, role, 'Renewal', date ?? sharedDates[0])
          continue
        } else if (status === 'unknown') {
          addReview(r.id, 'Requirement evidence could not be interpreted.', [
            role.rowId,
          ])
          continue
        }
        const start = role.startDate.iso
        if (!valid(start) || start > asOf) {
          addReview(r.id, 'Missing or invalid role start date.', [role.rowId])
          continue
        }
        if (r.governForDays && (now - stamp(start)) / DAY > r.governForDays)
          continue
        const due = new Date(stamp(start) + r.days * DAY)
          .toISOString()
          .slice(0, 10)
        add(r, role, 'Initial', due)
      }
    }
  }
  for (const r of input)
    if (!(columns.get(normal(r.column)) >= 0))
      review.set(r.id, {
        name: '',
        requirement: r.id,
        reason: 'Required input column is missing or ambiguous.',
        sourceRows: [],
      })
  if (snapshot.unlinked.length)
    review.set('unlinked', {
      name: '',
      requirement: 'Identity',
      reason:
        snapshot.unlinked.length +
        ' source rows could not be linked to a Scout Number.',
      sourceRows: [],
    })
  const rows = [...output.values()].sort(
    (a, b) =>
      a.window.rank - b.window.rank ||
      a.days - b.days ||
      a.name.localeCompare(b.name, 'en-GB') ||
      a.number.localeCompare(b.number, 'en-GB') ||
      a.sourceRows[0] - b.sourceRows[0],
  )
  return { asOf, rows, review: [...review.values()] }
}
