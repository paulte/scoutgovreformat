import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import {
  browserCoveragePreflight,
  checkStagedCode,
} from './browser-coverage-preflight.mjs'

test('D10 preflight: mappings reproduce the exact built page and embedded worker', () => {
  const entries = readdirSync('site').sort()
  const staged = readFileSync('site/app.bundle.mjs', 'utf8')
  const { status, targets } = browserCoveragePreflight(staged)
  assert.equal(status, 'mapping-preflight-only')
  assert.deepEqual(readdirSync('site').sort(), entries)
  assert.equal(readFileSync('site/app.bundle.mjs', 'utf8'), staged)
  assert.doesNotMatch(staged, /sourceMappingURL=/)
  assert.ok(!entries.some((name) => name.endsWith('.map')))
  assert.ok(targets.page.generatedLineOffset > 0)
  assert.equal(targets.worker.generatedLineOffset, 0)
  assert.ok(targets.page.firstParty.includes('site/app.mjs'))
  assert.ok(targets.worker.firstParty.includes('site/scout-worker.mjs'))
  assert.ok(!targets.page.firstParty.includes('site/scout-worker.mjs'))
  assert.ok(
    Object.values(targets).every((target) =>
      target.firstParty.every((name) => name.startsWith('site/')),
    ),
  )
  assert.throws(
    () => browserCoveragePreflight(staged + '\n// altered asset\n'),
    /do not match the built asset/,
  )
})

test('D10 preflight: offsets include notices and reject a changed mapped worker', () => {
  const notices = '/* Bundled third-party notices\nworker notices\n*/\n'
  const mapped = 'const worker = "onmessage=()=>42"\n'
  assert.equal(checkStagedCode(notices + mapped, mapped), 3)
  assert.throws(
    () => checkStagedCode(notices + mapped.replace('42', '43'), mapped),
    /do not match the built asset/,
  )
})
