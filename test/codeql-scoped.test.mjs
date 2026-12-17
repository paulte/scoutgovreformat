import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('CodeQL replacement can be rehearsed without disabling the active scanner', () => {
  const workflow = readFileSync('.github/workflows/codeql-scoped.yml', 'utf8')
  const [scope, analyze] = workflow.split(/^  analyze:/m)
  assert.match(scope, /^  schedule:/m)
  assert.match(scope, /github\.event_name == 'workflow_dispatch'/)
  assert.match(
    scope,
    /head\.repo\.full_name == github\.repository[\s\S]*head\.ref == 'ci\/scoped-codeql-cutover'/,
  )
  assert.match(scope, /fetch-depth: 0/)
  assert.match(scope, /scripts\/docs-only-diff\.sh/)
  assert.doesNotMatch(scope, /security-events: write|pull_request_target/)
  assert.match(analyze, /needs\.scope\.outputs\.docs-only != 'true'/)
  assert.match(analyze, /\[actions, javascript-typescript\]/)
  assert.match(analyze, /upload: .*== 'true' && 'always' \|\| 'never'/)
  assert.match(analyze, /security-events: write/)
})
