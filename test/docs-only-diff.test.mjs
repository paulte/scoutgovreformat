import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const classifier = fileURLToPath(
  new URL('../scripts/docs-only-diff.sh', import.meta.url),
)

test('only a nonempty proven Git diff of ordinary Markdown gets the fast path', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'docs-ci-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (cmd, ...args) =>
    execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim()
  const git = (...args) => run('git', ...args)
  const commit = () => {
    git('add', '.')
    git('commit', '-qm', 'fixture')
    return git('rev-parse', 'HEAD')
  }
  git('init', '-q')
  git('config', 'user.name', 'Fixture')
  git('config', 'user.email', 'fixture@example.test')
  writeFileSync(join(cwd, 'app.js'), 'export {}')
  const base = commit()
  writeFileSync(join(cwd, 'a b.md'), '# New documentation')
  const docs = commit()
  for (const event of ['pull_request', 'push']) {
    assert.equal(run('bash', classifier, event, base, docs), 'true')
    assert.equal(run('bash', classifier, event, base, base), 'false')
    assert.equal(run('bash', classifier, event, '0'.repeat(40), docs), 'false')
  }
  assert.equal(
    run('bash', classifier, 'workflow_dispatch', base, docs),
    'false',
  )
  git('mv', 'app.js', 'renamed.md')
  const rename = commit()
  assert.equal(run('bash', classifier, 'push', docs, rename), 'false')
  symlinkSync('renamed.md', join(cwd, 'linked.md'))
  assert.equal(
    run('bash', classifier, 'pull_request', rename, commit()),
    'false',
  )
})
