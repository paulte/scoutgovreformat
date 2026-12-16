import assert from 'node:assert/strict'
import { test } from 'node:test'
import { quickChoices } from '../site/timeline-view.mjs'

test('REPORT-4 quick picks preserve first display text, blank and bounded uniqueness', () => {
  const input = [
    ' Pine ',
    'pine',
    '',
    ' ',
    ...Array.from({ length: 40 }, (_, i) => 'Person ' + i),
  ]
  const choices = quickChoices(input, (value) => value)
  assert.equal(choices.length, 30)
  assert.deepEqual(choices.slice(0, 3), ['Pine', '', 'Person 0'])
  assert.equal(choices.at(-1), 'Person 27')
})
