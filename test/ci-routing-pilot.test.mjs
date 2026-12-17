import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('routing pilot has a Markdown change alongside this JavaScript test', () => {
  const marker = readFileSync(
    new URL('../docs/ci-routing-pilot.md', import.meta.url),
    'utf8',
  )
  assert.match(marker, /^# CI routing pilot\n/)
})
