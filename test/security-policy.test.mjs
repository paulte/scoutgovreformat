import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const policy = readFileSync('SECURITY.md', 'utf8')

test('REPORT-1 policy links to the private GitHub advisory form and the spec', () => {
  assert.match(
    policy,
    /https:\/\/github\.com\/paulte\/scoutgovreformat\/security\/advisories\/new/,
  )
  assert.match(policy, /specs\/008-private-security-reporting\.md/)
})
test('REPORT-2 policy asks for synthetic examples and excludes real records', () => {
  assert.match(policy, /synthetic examples/i)
  assert.match(policy, /do not attach real exports or Scout records/i)
})
