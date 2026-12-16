import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { parseScoutTable } from '../site/scout-table.mjs'
import { buildSnapshot } from '../site/scout-model.mjs'
import { explainEntry } from '../site/timeline-view.mjs'
import {
  buildTimeline,
  classifyWindow,
  rules,
  validateRules,
} from '../site/governance-timeline.mjs'

test('REPORT-2 bundled rules are valid and reject invalid configuration', () => {
  assert.equal(rules.length, 18)
  assert.doesNotThrow(() => validateRules(rules))
  for (const edits of [
    { logic: 'REGEX' },
    { days: 1.5 },
    { column: '' },
    { logic: 'CONTAINS', value: '' },
    { governForDays: -1 },
  ]) {
    assert.throws(() => validateRules([{ ...rules[0], ...edits }]))
  }
  assert.throws(() => validateRules([rules[0], rules[0]]))
})

test('REPORT-4 the due window boundaries and colors are inclusive', () => {
  assert.deepEqual(
    [-1, 0, 31, 32, 92, 93, 183, 184, 365, 366].map(
      (n) => classifyWindow(n).color,
    ),
    [
      'red',
      'orange',
      'orange',
      'orange',
      'orange',
      'green',
      'green',
      'green',
      'green',
      'green',
    ],
  )
  assert.equal(classifyWindow(0).label, 'Within the month')
})

test('REPORT-3/5 shared renewals survive cutoff and preserve roles and identity', () => {
  const header = [
    'Number',
    'Name',
    'Email',
    'Unit',
    'Role',
    'Team',
    'Start Date',
    'Declaration',
    'Safety',
    'Safety Expiry',
  ]
  const source = buildSnapshot([
    header,
    [
      '007',
      'Example Volunteer',
      'test@example.org',
      'Long Unit Name',
      'Member',
      'Cubs',
      '01/01/2020',
      '❌',
      '⚡',
      '01/03/2027',
    ],
    [
      '007',
      'Example Volunteer',
      'test@example.org',
      'Unit',
      'Leader',
      'Scouts',
      '01/01/2020',
      '❌',
      '✅',
      '01/03/2027',
    ],
    [
      '008',
      'Example Volunteer',
      'other@example.org',
      'Other',
      'Member',
      'Cubs',
      '01/01/2020',
      '❌',
      '✅',
      '01/03/2027',
    ],
  ])
  const { asOf, rows } = buildTimeline(source, '2027-02-20')
  assert.equal(asOf, '2027-02-20')
  const safety = rows.filter(
    (r) => r.requirement === 'Safety' && r.kind === 'Renewal',
  )
  assert.equal(safety.length, 2)
  assert.equal(safety[0].basis, 'Safety Expiry from the pasted evidence')
  assert.equal(safety[0].sourceColumn, 'Safety Expiry')
  assert.deepEqual(safety.find((r) => r.number === '007').sourceRows, [1, 2])
  assert.equal(safety.find((r) => r.number === '007').unit, 'Unit')
  assert.ok(!rows.some((r) => r.requirement === 'Declaration'))
})

test('REPORT-2/3 literal request evidence and conflicting expiry dates do not produce guessed dates', () => {
  const head = [
    'Number',
    'Name',
    'Role',
    'Team',
    'Start Date',
    'DBS Status',
    'Disclosure',
    'DBS Expiry',
  ]
  const source = buildSnapshot([
    head,
    [
      '74',
      'Fictional Person',
      'Leader',
      'Scouts',
      '01/01/2026',
      'Status: Requested',
      '✅',
      '01/07/2026',
    ],
    [
      '74',
      'Fictional Person',
      'Member',
      'Cubs',
      '01/02/2026',
      'Status: Requested',
      '✅',
      '01/07/2027',
    ],
  ])
  const output = buildTimeline(source, '2026-06-01')
  assert.ok(!output.rows.some((r) => r.requirement === 'DBS renewal'))
  assert.ok(output.review.some((r) => r.requirement === 'DBS renewal'))
  assert.ok(!output.rows.some((r) => r.requirement === 'DBS request'))
})

test('REPORT-2 all bundled rules map against their real fixture headings', () => {
  const source = buildSnapshot(
    parseScoutTable(
      readFileSync(
        new URL(
          './fixtures/scouts-grouped-roles-synthetic.html',
          import.meta.url,
        ),
        'utf8',
      ),
    ),
  )
  assert.ok(source.roles.length > 0)
  const headings = new Set(source.source.columns)
  for (const rule of rules) {
    assert.ok(headings.has(rule.column), rule.column)
    if (rule.expiry) assert.ok(headings.has(rule.expiry), rule.expiry)
  }
  assert.ok(buildTimeline(source, '2026-12-16').rows.length > 0)
})
test('REPORT-3 cutoff is inclusive and invalid dates require review', () => {
  const src = buildSnapshot([
    [
      'Number',
      'Name',
      'Role',
      'Start Date',
      'Declaration',
      'First Response',
      'First Response Expiry',
      'Safety',
    ],
    ['003', 'Example', 'Leader', '01/01/2024', '❌', '⚡', '29/02/2025', '✔'],
    ['004', 'Another', 'Member', '31/02/2025', '❌', '✅', '01/07/2025', ''],
  ])
  const cutoff = buildTimeline(src, '2025-02-04')
  assert.ok(
    cutoff.rows.some(
      (r) => r.requirement === 'Declaration' && r.number === '003',
    ),
  )
  assert.ok(
    !buildTimeline(src, '2025-02-05').rows.some(
      (r) => r.requirement === 'Declaration' && r.number === '003',
    ),
  )
  assert.ok(
    cutoff.review.some(
      (r) => r.requirement === 'First Response' && r.number === '003',
    ),
  )
  assert.ok(
    cutoff.review.some(
      (r) => r.requirement === 'Declaration' && r.number === '004',
    ),
  )
  assert.ok(!cutoff.rows.some((r) => r.requirement === 'Safety'))
})

test('report provenance bounds visible appointment references', () => {
  assert.equal(
    explainEntry({ basis: 'Role start date + 30 days', sourceRows: [4] }),
    'Role start date + 30 days. Pasted appointment row 4.',
  )
  assert.equal(
    explainEntry({
      basis: 'Expiry evidence',
      sourceRows: [1, 2, 3, 4, 5, 6, 7],
    }),
    'Expiry evidence. Pasted appointment rows 1, 2, 3, 4, 5 and 2 more.',
  )
})

test('REPORT-4 keeps the rule description distinct from its source heading', () => {
  const snapshot = buildSnapshot([
    ['Number', 'Name', 'Role', 'Start Date', 'Profile'],
    ['007', 'Example Volunteer', 'Leader', '01/12/2026', '❌'],
  ])
  const { rows } = buildTimeline(snapshot, '2026-12-16')
  assert.equal(rows.length, 1)
  assert.equal(rows[0].requirement, 'Volunteer Profile')
  assert.equal(rows[0].sourceColumn, 'Profile')
})

test('REPORT-2/3 does not guess a deadline for repeated completed roles without expiry', () => {
  const snapshot = buildSnapshot([
    ['Number', 'Name', 'Role', 'Start Date', 'Safety', 'Safety Expiry'],
    ['42', 'Example Person', 'Team Member', '01/12/2026', '✅', ''],
    ['42', 'Example Person', 'Team Leader', '02/12/2026', '✅', ''],
  ])
  const safety = [{ ...rules.find((r) => r.id === 'Safety') }]
  const result = buildTimeline(snapshot, '2026-12-16', safety)
  assert.deepEqual(result.rows, [])
  assert.deepEqual(
    result.review.map(({ requirement, reason, sourceRows }) => ({
      requirement,
      reason,
      sourceRows,
    })),
    [
      {
        requirement: 'Safety',
        reason: 'Missing or invalid due date.',
        sourceRows: [1, 2],
      },
    ],
  )
})

test('REPORT-3/5 flags unlinked rows without assigning a deadline to them', () => {
  const snapshot = buildSnapshot([
    ['Number', 'Name', 'Role', 'Start Date', 'Profile'],
    ['', 'Example Person', 'Member', '01/12/2026', '❌'],
    ['007', 'Example Volunteer', 'Leader', '01/12/2026', '❌'],
  ])
  const profile = rules.filter((r) => r.id === 'Volunteer Profile')
  const result = buildTimeline(snapshot, '2026-12-16', profile)
  assert.deepEqual(
    result.rows.map((r) => r.number),
    ['007'],
  )
  const [review, ...extra] = result.review
  assert.deepEqual(extra, [])
  assert.equal(review.name, '')
  assert.equal(review.requirement, 'Identity')
  assert.deepEqual(review.sourceRows, [])
  assert.match(review.reason, /^1 .*could not be linked to a Scout Number\.$/)
})

test('REPORT-4 breaks matching due dates and names by Scout Number', () => {
  const snapshot = buildSnapshot([
    ['Number', 'Name', 'Role', 'Start Date', 'Profile'],
    ['008', 'Example Person', 'Member', '01/12/2026', '❌'],
    ['007', 'Example Person', 'Leader', '01/12/2026', '❌'],
  ])
  const profile = rules.filter((r) => r.id === 'Volunteer Profile')
  const { rows } = buildTimeline(snapshot, '2026-12-16', profile)
  assert.deepEqual(
    rows.map((r) => [r.number, r.sourceRows]),
    [
      ['007', [2]],
      ['008', [1]],
    ],
  )
})

test('REPORT-3 a valid disclosure avoids a duplicate request, but an expired one does not', () => {
  const snapshot = buildSnapshot([
    [
      'Number',
      'Name',
      'Role',
      'Start Date',
      'DBS Status',
      'Disclosure',
      'DBS Expiry',
    ],
    [
      '42',
      'Example Person',
      'Member',
      '01/12/2026',
      'Not started',
      '✅',
      '16/12/2026',
    ],
  ])
  const request = rules.filter((r) => r.id === 'DBS request')
  assert.deepEqual(buildTimeline(snapshot, '2026-12-16', request).rows, [])
  const { rows, review } = buildTimeline(snapshot, '2026-12-17', request)
  assert.deepEqual(review, [])
  assert.deepEqual(
    rows.map(({ requirement, date, sourceRows }) => [
      requirement,
      date,
      sourceRows,
    ]),
    [['DBS request', '2026-12-31', [1]]],
  )
})

test('REPORT-5 keeps conflicting identity details out of a shared renewal', () => {
  const snapshot = buildSnapshot([
    [
      'Number',
      'Name',
      'Email',
      'Role',
      'Start Date',
      'Safety',
      'Safety Expiry',
    ],
    [
      '42',
      'Example Person',
      'one@example.org',
      'Member',
      '01/12/2026',
      '✅',
      '16/03/2027',
    ],
    [
      '42',
      'Different Name',
      'two@example.org',
      'Leader',
      '02/12/2026',
      '✅',
      '16/03/2027',
    ],
  ])
  const safety = rules.filter((r) => r.id === 'Safety')
  const { rows, review } = buildTimeline(snapshot, '2026-12-16', safety)
  assert.deepEqual(
    rows.map(({ number, name, email, kind, date, sourceRows }) => ({
      number,
      name,
      email,
      kind,
      date,
      sourceRows,
    })),
    [
      {
        number: '42',
        name: '',
        email: '',
        kind: 'Renewal',
        date: '2027-03-16',
        sourceRows: [1, 2],
      },
    ],
  )
  assert.deepEqual(
    review.map(({ requirement, sourceRows }) => [requirement, sourceRows]),
    [['Identity', [1, 2]]],
  )
})
