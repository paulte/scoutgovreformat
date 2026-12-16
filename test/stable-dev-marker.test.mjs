import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { stageRelease, verifyArtifact } from '../scripts/release-artifact.mjs'
import {
  proveStableMarker,
  stableReleaseId,
  stampStableIndex,
  verifyStableIndex,
} from '../scripts/stable-dev-marker.mjs'

const root = 'https://scoutgovernance-dev.pages.dev/'
const source =
  '<!doctype html>\n<meta charset="utf-8">\n<title>same app</title>'
const commit = 'a'.repeat(40)
const id = stableReleaseId(commit, '42', '3')
const fresh = stampStableIndex(source, id)
const stale = stampStableIndex(source, stableReleaseId(commit, '42', '2'))

function reply(url, html = fresh, fields = {}) {
  return {
    status: 200,
    redirected: false,
    url: url.href,
    arrayBuffer: async () => Buffer.from(html),
    ...fields,
  }
}

test('STABLE-DEV-5 pins the candidate to its exact commit, run and attempt', () => {
  assert.equal(id, commit + '.42.3')
  assert.notEqual(fresh, stale)
  assert.doesNotThrow(() => verifyStableIndex(fresh, id))
  assert.throws(() => stampStableIndex(fresh, id), /insertion point/)
  assert.throws(() => verifyStableIndex(fresh + fresh, id), /duplicated/)
  assert.throws(() => verifyStableIndex(stale, id), /stale/)
  assert.throws(() => stableReleaseId(commit, '42&evil=true', '3'), /attempt/)
})

test('STABLE-DEV-5 reads the normal URL and cache-busted exact deployment', async () => {
  const calls = []
  await proveStableMarker(
    root,
    fresh,
    id,
    async (url, request) => {
      assert.equal(request.redirect, 'error')
      assert.ok(request.signal instanceof AbortSignal)
      calls.push([url.href, request.cache])
      return reply(url)
    },
    'nonce-for-test',
  )
  assert.deepEqual(calls, [
    [root, undefined],
    [root + '?release=' + id + '&probe=nonce-for-test', 'no-store'],
  ])
})

test('STABLE-DEV-5 fails when either route is stale, redirected, missing or wrong', async () => {
  for (const wrongUrl of [
    'https://scoutgovernance.pages.dev/',
    root + '?fake=1',
  ]) {
    await assert.rejects(
      () =>
        proveStableMarker(wrongUrl, fresh, id, () =>
          assert.fail('must not fetch'),
        ),
      /exact stable Dev root/,
    )
  }
  for (const stalePlain of [true, false]) {
    await assert.rejects(
      () =>
        proveStableMarker(root, fresh, id, async (url) =>
          reply(url, Boolean(url.search) !== stalePlain ? stale : fresh),
        ),
      /stale/,
    )
  }
  for (const [html, fields, error] of [
    [source, {}, /missing/],
    [fresh + 'changed bytes', {}, /bytes differ/],
    [fresh, { status: 304 }, /HTTP 200/],
    [fresh, { redirected: true }, /HTTP 200/],
    [fresh, { url: root + 'other' }, /HTTP 200/],
  ]) {
    await assert.rejects(
      () =>
        proveStableMarker(root, fresh, id, async (url) =>
          reply(url, html, fields),
        ),
      error,
    )
  }
})

test('STABLE-DEV-5 stamps and independently hashes only the hosted index', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'scout-stable-dev-test-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync('git', args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  for (const name of ['offline.mjs', 'package-lock.json', 'site']) {
    cpSync(name, join(repo, name), {
      recursive: true,
      filter: (path) =>
        !path.endsWith('offline.html') && !path.endsWith('app.bundle.mjs'),
    })
  }
  writeFileSync(join(repo, '.gitignore'), 'node_modules\ndist/\n')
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
    'Stable Dev source',
  )
  const commitSha = git('rev-parse', 'HEAD').toString().trim()
  const plain = stageRelease(repo)
  assert.doesNotMatch(
    readFileSync(join(repo, 'dist/release/index.html'), 'utf8'),
    /scout-governance-release/,
  )
  rmSync(join(repo, 'dist'), { recursive: true })
  const stable = stageRelease(repo, ['42', '3'])
  verifyStableIndex(
    readFileSync(join(repo, 'dist/release/index.html'), 'utf8'),
    stableReleaseId(commitSha, '42', '3'),
  )
  assert.deepEqual(
    stable.files.filter((entry) => entry.path !== 'index.html'),
    plain.files.filter((entry) => entry.path !== 'index.html'),
  )
  assert.notEqual(
    stable.files.find((entry) => entry.path === 'index.html').sha256,
    plain.files.find((entry) => entry.path === 'index.html').sha256,
  )
  const manifest = readFileSync(join(repo, 'dist/release-manifest.json'))
  assert.deepEqual(
    verifyArtifact(
      join(repo, 'dist'),
      commitSha,
      createHash('sha256').update(manifest).digest('hex'),
    ),
    stable,
  )
})
