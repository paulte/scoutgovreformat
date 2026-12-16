import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const workflow = readFileSync(
  new URL('../.github/workflows/dependency-review.yml', import.meta.url),
  'utf8',
).replace(/\r\n/g, '\n')

function assertReadOnlyReview(source) {
  assert.match(
    source,
    /^on:\n  pull_request:\n    branches: \[main\]\npermissions:\n  contents: read\nconcurrency:$/m,
  )
  assert.match(source, /^    runs-on: ubuntu-26\.04$/m)
  const steps = source.split(/^      - /m).slice(1)
  assert.equal(steps.length, 2, 'No extra executable steps')
  assert.match(
    steps[0],
    /if: vars\.ACTIONS_SPEND_BLOCKED != 'true'[\s\S]*exit 1/,
  )
  assert.match(
    steps[1],
    /^uses: actions\/dependency-review-action@[a-f0-9]{40}(?: # [^\n]+)?\n/,
  )
  assert.doesNotMatch(
    source,
    /\b(?:continue-on-error|pull_request_target):|\bsecrets\.|:\s*write\b/,
  )
}

function assertAdvisoryPolicy(source) {
  const expected = [
    'fail-on-severity: moderate',
    'fail-on-scopes: runtime, development, unknown',
    'vulnerability-check: true',
    'warn-only: false',
    'license-check: false',
    'comment-summary-in-pr: never',
  ]
  const inputLines = source
    .split(/^        with:\n/m)[1]
    ?.trim()
    .split('\n')
    .map((line) => line.trim())
  assert.deepEqual(
    inputLines,
    expected,
    'Use the explicit checked-in advisory policy without bypass inputs',
  )
}

test('DEP-1 runs only the pinned dependency check with read-only access', () => {
  assertReadOnlyReview(workflow)
  for (const unsafe of [
    workflow.replace('contents: read', 'contents: write'),
    workflow.replace('pull_request:', 'pull_request_target:'),
    workflow + '      - run: npm install\n',
  ])
    assert.throws(() => assertReadOnlyReview(unsafe))
})

test('DEP-2 rejects weakening the dependency advisory policy', () => {
  assertAdvisoryPolicy(workflow)
  for (const unsafe of [
    workflow.replace(
      'fail-on-severity: moderate',
      'fail-on-severity: critical',
    ),
    workflow.replace('runtime, development, unknown', 'runtime'),
    workflow.replace('vulnerability-check: true', 'vulnerability-check: false'),
    workflow.replace('warn-only: false', 'warn-only: true'),
    workflow + '          allow-ghsas: GHSA-synthetic-example\n',
  ])
    assert.throws(() => assertAdvisoryPolicy(unsafe))
})
