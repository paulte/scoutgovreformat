import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parseScoutTable } from '../site/scout-table.mjs'

test('INSPECT-4 preserves repeated roles and blank cells in a grouped export', () => {
  const input = readFileSync(
    new URL('./fixtures/scouts-grouped-roles-synthetic.html', import.meta.url),
    'utf8',
  )
  const [header, ...rows] = parseScoutTable(input)
  assert.equal(header.length, 36)
  assert.equal(header[4], 'Number')
  assert.equal(header.at(-1), 'DBS Status')
  assert.equal(rows.length, 79)
  assert.ok(rows.every((row) => row.length === header.length && row[4] !== ''))
  assert.equal(new Set(rows.map((row) => row[4])).size, 48)
  assert.equal(rows[0][12], '')
})
