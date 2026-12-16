import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const { scripts } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
)
const sourceFiles = [
  'site/expiry-dates.mjs',
  'site/governance-timeline.mjs',
  'site/input-limits.mjs',
  'site/scout-model.mjs',
  'site/scout-table.mjs',
]
const [, ...args] = scripts['test:coverage'].split(' ')

test('COV-1/2 shared verification enforces the documented coverage policy', () => {
  assert.equal(
    scripts['test']
      .split(' && ')
      .filter((step) => step === 'npm run test:coverage').length,
    1,
  )
  assert.ok(!scripts['test'].includes('node --test'))
  assert.deepEqual(args, [
    '--test',
    '--experimental-test-coverage',
    '--test-coverage-include-all',
    ...sourceFiles.map((path) => '--test-coverage-include=' + path),
    '--test-coverage-lines=95',
    '--test-coverage-branches=90',
    '--test-coverage-functions=95',
    '--test-reporter=spec',
    '--test-reporter-destination=stdout',
    '--test-reporter=./scripts/coverage-report.mjs',
    '--test-reporter-destination=stdout',
  ])
})

test('COV-2 an unexecuted covered file blocks the unit command', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'scout-coverage-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'site'))
  for (const path of sourceFiles)
    writeFileSync(
      join(cwd, path),
      'export function value(x) {\n  return x ? 1 : 2\n}\n',
    )
  const entry = join(cwd, 'sample.test.mjs')
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  delete env.NODE_V8_COVERAGE
  function run(covered) {
    writeFileSync(
      entry,
      covered
        .map(
          (path, i) =>
            'import { value as v' +
            i +
            " } from './" +
            path +
            "'\n" +
            'v' +
            i +
            '(true); v' +
            i +
            '(false)',
        )
        .join('\n'),
    )
    const result = spawnSync(
      process.execPath,
      args.filter((arg) => !arg.startsWith('--test-reporter')),
      {
        cwd,
        env,
        encoding: 'utf8',
      },
    )
    if (result.error) throw result.error
    return result
  }
  const full = run(sourceFiles)
  assert.equal(full.status, 0, full.stdout + full.stderr)
  const incomplete = run(sourceFiles.slice(1))
  assert.equal(incomplete.status, 1)
  assert.match(
    incomplete.stdout + incomplete.stderr,
    /coverage.*(?:threshold|does not meet)/i,
  )
})
