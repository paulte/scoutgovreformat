import assert from 'node:assert/strict'
import test from 'node:test'
import { createImportSummary, displayLabel } from '../site/import-summary.mjs'
import { buildSnapshot } from '../site/scout-model.mjs'

test('DEBUG-3/5 deduplicates people, roles and scoped teams while ingesting rows', () => {
  const columns = [
    'Number',
    'Name',
    'Role',
    'Unit',
    'Team',
    'Group',
    'District',
  ]
  const rows = [
    ['007', 'A. Example', 'Team Member', 'North', 'Cubs', 'Oak', 'Red'],
    ['007', 'A. Example', ' team   MEMBER ', 'South', 'Cubs', 'Oak', 'Blue'],
    ['007', 'A. Example', 'Trustee', 'South', 'Cubs', 'Oak', 'Blue'],
    ['008', 'B. Example', 'Team Member', 'South', ' cubs ', 'Oak', 'Blue'],
    ['', 'C. Example', 'Team Member', '', 'Beavers', 'Elm', ''],
    ['009', 'D. Example', 'undefined', '', '', '', ''],
  ]
  const summary = createImportSummary(columns)
  const history = []
  const snapshot = buildSnapshot([columns, ...rows], (row, observation) => {
    summary.add(row, observation)
    history.push(summary.running())
  })
  assert.deepEqual(
    history.map(({ people, pairs }) => [people, pairs]),
    [
      [1, 1],
      [1, 1],
      [1, 2],
      [2, 3],
      [2, 3],
      [3, 3],
    ],
  )
  assert.equal(snapshot.people.size, 3)
  assert.deepEqual(summary.result(), {
    rows: 6,
    people: 3,
    pairs: 3,
    unlinked: 1,
    units: 2,
    teams: 2,
    groups: 2,
    districts: 2,
    unscopedTeams: 1,
    unscopedGroups: 1,
    roles: [
      { label: 'Team Member', people: 2, appointments: 4 },
      { label: 'Trustee', people: 1, appointments: 1 },
    ],
    omittedRoles: 0,
  })
})

test('DEBUG-5 missing or ambiguous location headings are not inferred', () => {
  const summary = createImportSummary([
    'Number',
    'Unit',
    'Team',
    'Group',
    ' GROUP ',
  ])
  summary.add(['007', 'Unit', 'Team', 'Two names', 'Second'], { number: '007' })
  assert.equal(summary.result().units, 1)
  assert.equal(summary.result().groups, null)
  assert.equal(summary.result().districts, null)
})

test('DEBUG-3/5 controls and lengths are bounded and role list is capped', () => {
  assert.equal(displayLabel('Ada\n\u202e Example'), 'Ada Example')
  assert.equal(displayLabel('x'.repeat(120)).length, 101)
  const summary = createImportSummary(['Role'])
  for (let i = 0; i < 30; i++) summary.add(['Role ' + i], { number: '007' })
  assert.equal(summary.result().roles.length, 20)
  assert.equal(summary.result().omittedRoles, 10)
  assert.equal(summary.result().pairs, 30)
})
