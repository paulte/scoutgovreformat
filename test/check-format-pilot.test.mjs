import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { checkFormatPilot } from '../scripts/check-format-pilot.mjs'
import { file } from '../scripts/pr-repair-pilot.mjs'
import { gitBlobSHA } from '../scripts/pr-repair-plan.mjs'

const base = 'a'.repeat(40)
const head = 'b'.repeat(40)
const before =
  '# Formatter webhook pilot\n\n-   Disposable trigger test after enabling the subscription.\n-    Not for merge.\n'
const after =
  '# Formatter webhook pilot\n\n- Disposable trigger test after enabling the subscription.\n- Not for merge.\n'

function reading(source, options = {}) {
  return (command) => {
    if (command === 'merge-base') return options.mergeBase ?? base
    if (command === 'diff') return options.diff ?? 'A\0' + file + '\0'
    if (command === 'ls-tree') {
      return (
        options.tree ?? '100644 blob ' + gitBlobSHA(source) + '\t' + file + '\0'
      )
    }
    assert.equal(command, 'show')
    assert.ok(
      Object.keys(options).length === 0,
      'mismatches must not read content',
    )
    return source
  }
}

test('the genuine before blob fails and its approved repair passes', async () => {
  assert.equal(gitBlobSHA(before), '5e634a2396a38c864a040e7ea0908d65b9be8d65')
  assert.equal(gitBlobSHA(after), '50c4a36cb3edcf0619d884e37e7168889862a565')
  assert.equal(await checkFormatPilot(base, head, reading(before)), 'fix')
  assert.equal(await checkFormatPilot(base, head, reading(after)), 'pass')
})

test('the format check skips mismatched, added extra and non-regular paths', async () => {
  for (const options of [
    { mergeBase: head },
    { diff: 'A\0docs/other.md\0' },
    { diff: 'A\0' + file + '\0M\0README.md\0' },
    { diff: 'M\0' + file + '\0' },
    { tree: '120000 blob ' + gitBlobSHA(before) + '\t' + file + '\0' },
  ]) {
    assert.equal(
      await checkFormatPilot(base, head, reading(before, options)),
      'skip',
    )
  }
})

test('ordinary Markdown, Renovate and dispatch cannot select the pilot check', async () => {
  const workflow = await readFile(
    new URL('../.github/workflows/release.yml', import.meta.url),
    'utf8',
  )
  const [ordinary, scoped] = workflow.split(
    '      - name: Load trusted Verify baseline for the disposable App pilot\n',
  )
  assert.match(ordinary, /run: node scripts\/check-docs\.mjs/)
  assert.doesNotMatch(ordinary, /check-format-pilot/)
  const [gate, remaining] = scoped.split(
    "      - if: steps.scope.outputs.docs_only != 'true'",
  )
  for (const predicate of [
    "steps.scope.outputs.docs_only == 'true'",
    "github.event_name == 'pull_request'",
    "github.repository == 'paulte/scoutgovreformat'",
    "vars.FORMAT_APP_PILOT_ENABLED == 'true'",
    "vars.FORMAT_APP_PILOT_PR != ''",
    "format('{0}', github.event.pull_request.number) == vars.FORMAT_APP_PILOT_PR",
    "github.event.pull_request.base.ref == 'main'",
    'github.event.pull_request.head.repo.id == github.event.repository.id',
    "github.event.pull_request.head.ref == 'test/scout-format-app-proof'",
    "github.event.pull_request.user.login == 'paulte'",
    'github.event.pull_request.draft == false',
  ]) {
    assert.ok(
      (gate.includes(predicate) && gate.includes(predicate + ' &&')) ||
        gate.includes(predicate + '\n        uses:'),
    )
  }
  assert.match(gate, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/)
  assert.match(gate, /path: \.format-pilot-base/)
  assert.match(gate, /persist-credentials: false/)
  assert.match(gate, /fetch-depth: 0/)
  assert.match(gate, /if: steps\.format_pilot_base\.outcome == 'success'/)
  assert.match(gate, /working-directory: \.format-pilot-base/)
  assert.match(gate, /npm ci --ignore-scripts --no-audit --no-fund/)
  assert.match(gate, /node scripts\/check-format-pilot\.mjs/)
  assert.doesNotMatch(gate, /secrets\.|GH_TOKEN|workflow_dispatch/)
  assert.match(remaining, /run: sh scripts\/verify-clean\.sh/)
})
