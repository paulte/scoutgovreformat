import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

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
  assert.equal(steps.length, 4, 'No extra executable steps')
  assert.match(
    steps[0],
    /if: vars\.ACTIONS_SPEND_BLOCKED != 'true'[\s\S]*exit 1/,
  )
  assert.match(
    steps[1],
    /^uses: actions\/checkout@[a-f0-9]{40}[^\n]*\n        with:\n          persist-credentials: false\n          fetch-depth: 0\n$/,
  )
  assert.match(steps[2], /git show "\$BASE:scripts\/docs-only-diff\.sh"/)
  assert.match(
    steps[3],
    /if: steps\.scope\.outputs\.docs_only != 'true'\n        uses: actions\/dependency-review-action@[a-f0-9]{40}(?: # [^\n]+)?\n/,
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
    .split(/^        with:\n/m)
    .at(-1)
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
    workflow.replace('$BASE:scripts/', '$HEAD:scripts/'),
    workflow.replace("docs_only != 'true'", "docs_only == 'true'"),
    workflow.replace('fetch-depth: 0', 'fetch-depth: 1'),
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

test('dependency review only skips after the actual workflow step proves a complete Markdown diff', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'dependency-routing-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const command = (bin, args, env = process.env) =>
    execFileSync(bin, args, { cwd, env, encoding: 'utf8' }).trim()
  const git = (...args) => command('git', args)
  const commit = () => {
    git('add', '.')
    git('commit', '-qm', 'fixture')
    return git('rev-parse', 'HEAD')
  }
  const output = join(tmpdir(), basename(cwd) + '-output')
  t.after(() => rmSync(output, { force: true }))
  const classify = (base, head) => {
    writeFileSync(output, '')
    const script = workflow.match(
      /id: scope[\s\S]*?run: \|\n((?: {10}[^\n]+\n)+)/,
    )[1]
    command('bash', ['-c', script], {
      ...process.env,
      BASE: base,
      HEAD: head,
      GITHUB_OUTPUT: output,
    })
    return readFileSync(output, 'utf8').trim()
  }
  git('init', '-q')
  git('config', 'user.name', 'Fixture')
  git('config', 'user.email', 'fixture@example.test')
  writeFileSync(join(cwd, 'package.json'), '{}')
  const noClassifier = commit()
  mkdirSync(join(cwd, 'scripts'))
  writeFileSync(
    join(cwd, 'scripts/docs-only-diff.sh'),
    readFileSync(new URL('../scripts/docs-only-diff.sh', import.meta.url)),
  )
  const base = commit()
  for (let i = 0; i < 301; i++)
    writeFileSync(join(cwd, 'doc-' + i + '.md'), '# Doc')
  const docs = commit()
  assert.equal(classify(base, docs), 'docs_only=true')
  assert.equal(classify(base, base), 'docs_only=false')
  assert.equal(classify('0'.repeat(40), docs), 'docs_only=false')
  assert.equal(classify(noClassifier, docs), 'docs_only=false')
  writeFileSync(join(cwd, 'package.json'), '{"name":"changed"}')
  writeFileSync(join(cwd, 'scripts/docs-only-diff.sh'), 'echo true\n')
  assert.equal(classify(base, commit()), 'docs_only=false')
})
