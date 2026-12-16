import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) =>
  JSON.parse(readFileSync('.github/rulesets/' + name + '.json', 'utf8'))
const pr = read('main-pr-only')
const ci = read('main-required-ci')

test('MAIN-1 PR-only rules apply solely to main, with no bypass', () => {
  for (const ruleset of [pr, ci]) {
    assert.equal(ruleset.target, 'branch')
    assert.equal(ruleset.enforcement, 'active')
    assert.deepEqual(ruleset.conditions.ref_name, {
      include: ['refs/heads/main'],
      exclude: [],
    })
    assert.deepEqual(ruleset.bypass_actors, [])
  }
  assert.deepEqual(pr.rules.map((x) => x.type).sort(), [
    'deletion',
    'non_fast_forward',
    'pull_request',
  ])
  const params = pr.rules.find((x) => x.type === 'pull_request').parameters
  assert.equal(params.required_review_thread_resolution, true)
  assert.equal(params.required_approving_review_count, 0)
})

test('MAIN-2 require current GitHub Actions Linux and macOS checks', () => {
  assert.deepEqual(ci.rules, [
    {
      type: 'required_status_checks',
      parameters: {
        strict_required_status_checks_policy: true,
        do_not_enforce_on_create: false,
        required_status_checks: [
          { context: 'verify', integration_id: 15368 },
          { context: 'verify-macos', integration_id: 15368 },
        ],
      },
    },
  ])
})
