import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  assetTypes,
  readPolicy,
  readStage,
  withStage,
} from '../scripts/shipped-files.mjs'

const policy = readFileSync(
  new URL('../site/_headers', import.meta.url),
  'utf8',
)
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'scout-stage-test-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  for (const name of Object.keys(assetTypes))
    writeFileSync(join(root, name), 'synthetic ' + name)
  writeFileSync(join(root, '_headers'), policy)
  return root
}

test('SHIP-1: explicit stage reads candidate bytes without building or changing files', async (t) => {
  const root = fixture(t)
  await withStage(['--stage', root], ({ assets, offlinePath }) => {
    assert.equal(
      assets.get('/app.bundle.mjs').body.toString(),
      'synthetic app.bundle.mjs',
    )
    assert.equal(readFileSync(offlinePath, 'utf8'), 'synthetic offline.html')
    writeFileSync(join(root, 'offline.html'), 'changed after snapshot')
    assert.equal(readFileSync(offlinePath, 'utf8'), 'synthetic offline.html')
  })
  assert.ok(readStage(root).assets.has('/offline.html'))
  await assert.rejects(
    withStage(['--stage'], () => assert.fail('accepted bad CLI usage')),
    /Usage/,
  )
})

test('SHIP-1: refuse unexpected files, directories, symlinks, missing and empty files', (t) => {
  const root = fixture(t)
  const extra = join(root, 'member-data.html')
  writeFileSync(extra, 'synthetic')
  assert.throws(() => readStage(root), /exactly five/)
  rmSync(extra)
  const script = join(root, 'app.bundle.mjs')
  rmSync(script)
  assert.throws(() => readStage(root), /exactly five/)
  symlinkSync('index.html', script)
  assert.throws(() => readStage(root), /exactly five/)
  rmSync(script)
  mkdirSync(script)
  assert.throws(() => readStage(root), /exactly five/)
  rmSync(script, { recursive: true })
  writeFileSync(script, '')
  assert.throws(() => readStage(root), /Empty staged asset/)
})

test('SHIP-2: require the shipped policy and fail closed on missing or unsafe variants', () => {
  assert.equal(readPolicy(policy)['cache-control'], 'no-store')
  assert.throws(
    () => readPolicy(policy.replace('no-store', 'public')),
    /cache-control/,
  )
  assert.throws(
    () => readPolicy(policy.replace(/^[ \t]*Referrer-Policy:.*\n/m, '')),
    /missing/,
  )
  assert.throws(
    () => readPolicy(policy + '  cache-control: no-store\n'),
    /Duplicate/,
  )
  assert.throws(
    () => readPolicy(policy + '/index.html\n  X-Example: text\n'),
    /Unsupported/,
  )
  assert.throws(
    () => readPolicy(policy.replace("connect-src 'none'", 'connect-src *')),
    /CSP/,
  )
  assert.throws(
    () => readPolicy(policy.replace("frame-ancestors 'none'", '')),
    /Missing CSP/,
  )
})

test('SHIP-2: unsafe policy in the candidate is rejected even when the source policy is safe', (t) => {
  const root = fixture(t)
  writeFileSync(
    join(root, '_headers'),
    policy.replace("connect-src 'none'", 'connect-src *'),
  )
  assert.throws(() => readStage(root), /CSP/)
})
