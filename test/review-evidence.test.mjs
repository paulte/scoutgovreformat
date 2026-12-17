import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')

function verifyTemplate(source) {
  const evidence = source
    .split('## Review evidence for the current commit\n')[1]
    ?.split('\n## ')[0]
  assert.ok(evidence, 'Missing current-head review evidence section')
  for (const field of [
    'Head SHA and applicable review or check links',
    'CodeQL, dependency or other security checks, Sourcery',
    'owner, next step and closure test',
    'escalate unresolved security findings privately',
    'link each reply posted on this PR',
    'completed review had no findings',
    'Mark genuine unresolved items separately',
    'link fresh required checks',
    'review outcome on the new head',
    'pending, skipped or unavailable',
    "Don't report that review as passed",
  ]) {
    assert.ok(evidence.includes(field), 'Missing review requirement: ' + field)
  }
}

test('DEV-8 asks PR authors for current-head checks and actual review replies', () => {
  verifyTemplate(read('../.github/pull_request_template.md'))
  const agents = read('../AGENTS.md')
  assert.match(agents, /PR template’s review evidence/)
  assert.match(agents, /attempt a safe, in-scope fix for every valid finding/)
  assert.match(agents, /Do not suppress, dismiss or bypass a security finding/)
  assert.match(agents, /architecture if a component or trust boundary changes/)
  assert.match(agents, /issue or open tech debt entry/)
  assert.match(agents, /security reporting policy/)
  assert.match(
    read('../specs/003-development-workflow.md'),
    /DEV-8.*CodeQL.*Sourcery/,
  )
  assert.match(
    read('../.github/pull_request_template.md'),
    /Principles, architecture and decision changes/,
  )
  assert.match(agents, /links to replies actually posted in the PR/)
  assert.match(agents, /A chat summary is not evidence/)
  assert.match(agents, /skipped or unavailable, report that status, not passed/)
})

test('DEV-8 rejects a template that omits inline replies or treats skips as passes', () => {
  const template = read('../.github/pull_request_template.md')
  for (const modified of [
    template.replace('link each reply posted on this PR', 'summarise replies'),
    template.replace(
      'CodeQL, dependency or other security checks, Sourcery',
      'Sourcery only',
    ),
    template.replace('owner, next step and closure test', 'next step'),
    template.replace(
      "Don't report that review as passed",
      'Report that review as passed',
    ),
  ]) {
    assert.throws(() => verifyTemplate(modified))
  }
})

test('TEST-1/5 asks for traceable evidence for changed user journeys', () => {
  const template = read('../.github/pull_request_template.md')
  const spec = read('../specs/041-testing-strategy.md')
  assert.match(template, /Changed user journeys: link acceptance IDs to tests/)
  assert.match(template, /happy path and relevant failure or recovery path/)
  assert.match(template, /editions\/browsers/)
  assert.match(template, /uncovered journey under its open debt ID/)
  assert.match(spec, /### Current journey map/)
  assert.match(read('../docs/architecture.md'), /041-testing-strategy\.md/)
})
