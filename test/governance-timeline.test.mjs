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
