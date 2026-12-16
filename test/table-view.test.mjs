import test from 'node:test'
import assert from 'node:assert/strict'
import { filterRows, project } from '../site/table-view.mjs'

test('SCOUT-3 match any cell in source order', () => {
  assert.deepEqual(
    filterRows(
      [
        ['1', 'Pat'],
        ['2', 'Lee'],
        ['PAT', '3'],
      ],
      'pa',
    ),
    [
      ['1', 'Pat'],
      ['PAT', '3'],
    ],
  )
})

test('SCOUT-3 display selected columns and optionally trim outer whitespace', () => {
  const rows = [
    ['Number', 'Name'],
    ['007', ' Lee, Pat '],
    ['008', ''],
  ]
  assert.deepEqual(project(rows, [0], true), [['Number'], ['007'], ['008']])
  assert.deepEqual(project(rows, [1], true), [['Name'], ['Lee, Pat'], ['']])
  assert.equal(project(rows, [1], false)[1][0], ' Lee, Pat ')
  assert.throws(() => project(rows, [], false))
})
