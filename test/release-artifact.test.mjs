import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import {
  files,
  manifestFor,
  stageRelease,
  verifyArtifact,
} from '../scripts/release-artifact.mjs'

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'scout-release-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const digest = (value) => createHash('sha256').update(value).digest('hex')
const hash = 'a'.repeat(40)
function stageFixture(dir) {
  mkdirSync(dir)
  for (const name of files) writeFileSync(join(dir, name), 'fixture ' + name)
}

test('ARTIFACT-1/2 clean snapshots produce identical staged bytes and omit unrelated inputs', (t) => {
  const repo = temp(t)
  const git = (...args) =>
    execFileSync('git', args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  for (const name of ['offline.mjs', 'package-lock.json', 'site'])
    cpSync(name, join(repo, name), {
      recursive: true,
      filter: (source) =>
        !source.endsWith('offline.html') && !source.endsWith('app.bundle.mjs'),
    })
  writeFileSync(join(repo, '.gitignore'), 'node_modules\ndist/\n')
  symlinkSync(resolve('node_modules'), join(repo, 'node_modules'), 'dir')
  writeFileSync(
    join(repo, 'site', 'private-looking-synthetic.txt'),
    'a source fixture that must not ship',
  )
  git('add', '.')
  git(
    '-c',
    'user.name=Test Fixture',
    '-c',
    'user.email=release-test@example.org',
    'commit',
    '--no-gpg-sign',
    '-qm',
    'Synthetic release inputs',
  )
  const commit = git('rev-parse', 'HEAD').toString().trim()
  writeFileSync(join(repo, 'untracked.txt'), 'synthetic change')
  assert.throws(() => stageRelease(repo), /clean checkout/)
  assert.equal(existsSync(join(repo, 'dist')), false)
  rmSync(join(repo, 'untracked.txt'))
  const result = stageRelease(repo)
  assert.equal(result.sourceCommit, commit)
  assert.deepEqual(
    result.files.map((x) => x.path),
    files,
  )
  assert.equal(
    existsSync(join(repo, 'dist/release/private-looking-synthetic.txt')),
    false,
  )
  assert.equal(
    existsSync(join(repo, 'dist/release/release-manifest.json')),
    false,
  )
  assert.doesNotMatch(
    readFileSync(join(repo, 'dist/release/offline.html'), 'utf8'),
    /src="\.\/app\.bundle\.mjs"/,
  )
  assert.deepEqual(
    verifyArtifact(
      join(repo, 'dist'),
      commit,
      digest(readFileSync(join(repo, 'dist/release-manifest.json'))),
    ),
    result,
  )
  assert.throws(() => stageRelease(repo), /already exists/)
})

test('ARTIFACT-3 changed, extra, missing or linked files fail exact verification', (t) => {
  const root = temp(t)
  const dir = join(root, 'release')
  stageFixture(dir)
  const manifest = manifestFor(dir, hash)
  writeFileSync(join(root, 'release-manifest.json'), JSON.stringify(manifest))
  const trusted = digest(JSON.stringify(manifest))
  assert.deepEqual(verifyArtifact(root, hash, trusted), manifest)
  assert.throws(
    () => verifyArtifact(root, 'b'.repeat(40), trusted),
    /does not match/,
  )
  writeFileSync(join(dir, 'index.html'), 'changed fixture')
  assert.throws(() => verifyArtifact(root, hash, trusted), /does not match/)
  writeFileSync(join(dir, 'index.html'), 'fixture index.html')
  writeFileSync(join(dir, 'extra.html'), 'extra fixture')
  assert.throws(() => verifyArtifact(root, hash, trusted), /exactly/)
  rmSync(join(dir, 'extra.html'))
  rmSync(join(dir, '_headers'))
  assert.throws(() => verifyArtifact(root, hash, trusted), /exactly/)
  symlinkSync(join(dir, 'style.css'), join(dir, '_headers'))
  assert.throws(() => verifyArtifact(root, hash, trusted), /exactly/)
})

test('ARTIFACT-3 rejects manifest drift even for the expected source commit', (t) => {
  const root = temp(t)
  const dir = join(root, 'release')
  stageFixture(dir)
  const manifest = manifestFor(dir, hash)
  const trusted = digest(JSON.stringify(manifest))
  writeFileSync(join(dir, 'index.html'), 'different bytes from the same commit')
  const replacement = manifestFor(dir, hash)
  writeFileSync(
    join(root, 'release-manifest.json'),
    JSON.stringify(replacement),
  )
  assert.throws(
    () => verifyArtifact(root, hash, trusted),
    /expected trusted digest/,
  )
  assert.throws(() => verifyArtifact(root, hash), /independently retained/)
})

test('ARTIFACT-1 refuses output when build bytes depend on the source directory', (t) => {
  const repo = temp(t)
  const git = (...args) =>
    execFileSync('git', args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  writeFileSync(join(repo, '.gitignore'), 'node_modules\ndist/\n')
  mkdirSync(join(repo, 'site'))
  for (const name of ['_headers', 'index.html', 'style.css'])
    writeFileSync(join(repo, 'site', name), 'synthetic fixture ' + name)
  writeFileSync(
    join(repo, 'offline.mjs'),
    [
      "import {writeFileSync} from 'node:fs'",
      "import {join} from 'node:path'",
      'const out=process.argv[3]',
      "writeFileSync(join(out,'app.bundle.mjs'),process.cwd())",
      "writeFileSync(join(out,'offline.html'),'synthetic fixture')",
    ].join('\n'),
  )
  symlinkSync(resolve('node_modules'), join(repo, 'node_modules'), 'dir')
  git('add', '.')
  git(
    '-c',
    'user.name=Test Fixture',
    '-c',
    'user.email=release-test@example.org',
    'commit',
    '--no-gpg-sign',
    '-qm',
    'Synthetic non-reproducible build',
  )
  assert.throws(() => stageRelease(repo), /Independent builds differ/)
  assert.equal(existsSync(join(repo, 'dist')), false)
})
