import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { classifyPaths } from '../scripts/check-change-report.mjs'

const cli = fileURLToPath(
  new URL('../scripts/check-change-report.mjs', import.meta.url),
)

test('CHECK-1 reports known paths and ignores routine application-only paths', () => {
  assert.deepEqual(
    classifyPaths([
      'site/style.css',
      'Makefile',
      'test/a.mjs',
      'test/a.mjs',
      'site/input-limits.mjs',
      'site/app.mjs',
      '.nvmrc',
      'docs/check-change-review.md',
      'docs/public-repository-safeguards.md',
    ]),
    [
      { area: 'verification', path: '.nvmrc' },
      { area: 'format scope', path: 'Makefile' },
      { area: 'policy', path: 'docs/check-change-review.md' },
      { area: 'policy', path: 'docs/public-repository-safeguards.md' },
      { area: 'input boundary', path: 'site/app.mjs' },
      { area: 'input boundary', path: 'site/input-limits.mjs' },
      { area: 'verification', path: 'test/a.mjs' },
    ],
  )
})

test('CHECK-1 and CHECK-2 compare committed paths, report deleted checks, and reject invalid refs', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'scout-assurance-'))
  const git = (...args) =>
    execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  const run = (...args) =>
    spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' })
  try {
    git('init', '-q')
    git('config', 'user.name', 'Synthetic Test')
    git('config', 'user.email', 'test@example.org')
    git('config', 'core.hooksPath', '.test-no-hooks')
    mkdirSync(join(cwd, 'test'))
    writeFileSync(join(cwd, 'test/check.mjs'), '// synthetic\n')
    git('add', 'test/check.mjs')
    git('commit', '-qm', 'base', '--no-gpg-sign')
    const base = git('rev-parse', 'HEAD')
    const noChanges = run(base)
    assert.equal(noChanges.status, 0)
    assert.match(noChanges.stdout, /unlisted paths still need review/)
    git('rm', 'test/check.mjs')
    git('commit', '-qm', 'remove check', '--no-gpg-sign')
    const change = run(base)
    assert.equal(change.status, 0)
    assert.match(change.stdout, /verification: "test\/check\.mjs"/)
    assert.equal(git('status', '--porcelain'), '')
    const invalid = run('missing-ref')
    assert.equal(invalid.status, 2)
    assert.match(invalid.stderr, /Cannot compare/)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
