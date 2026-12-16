import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSnapshot } from '../site/scout-model.mjs'
import { buildTimeline } from '../site/governance-timeline.mjs'
import {
  asOf,
  colors,
  expected,
  expectedReview,
  input,
} from './fixtures/governance-reference.mjs'

test('REF-1: exact synthetic timeline, role provenance and review', () => {
  const { rows, review } = buildTimeline(buildSnapshot(input), asOf)
  assert.deepEqual(
    rows.map((row) =>
      [
        row.kind,
        row.requirement,
        row.sourceColumn,
        row.window.label,
        row.unit,
        row.name,
        row.email,
        row.date.split('-').reverse().join('/') + '\n' + row.distance,
        'Basis',
      ].map(String),
    ),
    expected,
  )
  assert.deepEqual(
    rows.map(({ window }) => window.color),
    colors,
  )
  assert.deepEqual(
    rows.map(({ number }) => number),
    ['901', '902', '703', '703', '703'],
  )
  assert.deepEqual(
    rows.map(({ sourceRows }) => sourceRows),
    [[2], [1], [3], [3, 4], [3, 4]],
  )
  assert.deepEqual(
    review.map(({ name, requirement, reason }) => [name, requirement, reason]),
    expectedReview,
  )
  assert.deepEqual(
    review.map(({ sourceRows }) => sourceRows),
    [[5], [5], [6], [7, 8]],
  )
})
