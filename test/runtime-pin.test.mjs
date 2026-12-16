import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { assertRuntime, checkRuntime } from '../scripts/check-runtime.mjs'

test('TOOLCHAIN-1: the verification runtime matches the exact repository pin', () => {
  checkRuntime()
})

test('TOOLCHAIN-2: wrong, floating and missing runtime versions fail closed', () => {
  assert.throws(
    () => assertRuntime('26.15.0\n', '26.15.1'),
    /Expected Node 26\.15\.0/,
  )
  for (const value of ['26', '26.x', '>=26.0.0', 'node', '']) {
    assert.throws(
      () => assertRuntime(value, '26.15.0'),
      /Expected an exact Node version/,
    )
  }
})

test('TOOLCHAIN-3: CI consumes the pin and the same clean entry point in the required Linux gate', () => {
  const workflow = readFileSync(
    new URL('../.github/workflows/release.yml', import.meta.url),
    'utf8',
  )
  const clean = readFileSync(
    new URL('../scripts/verify-clean.sh', import.meta.url),
    'utf8',
  )
  const jobs = [
    ...workflow.matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:|(?![\s\S]))/gm),
  ]
  const preview = readFileSync(
    new URL('../.github/workflows/pages-dev.yml', import.meta.url),
    'utf8',
  )
  const previewJobs = [
    ...preview.matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:|(?![\s\S]))/gm),
  ]
  for (const [source, names] of [
    [jobs, ['verify', 'candidate', 'stable-dev-candidate']],
    [previewJobs, ['inspect', 'publish-pr', 'prove-preview']],
  ]) {
    for (const name of names) {
      const job = source.find(([, id]) => id === name)?.[2]
      assert.ok(job, 'Missing workflow job ' + name)
      assert.match(job, /uses: actions\/setup-node@[0-9a-f]{40}/)
      assert.match(job, /node-version-file: ['"]?\.nvmrc['"]?/)
    }
  }
  assert.doesNotMatch(preview, /^\s*node-version:/m)
  assert.doesNotMatch(workflow, /^\s*node-version:/m)
  assert.equal(
    [...workflow.matchAll(/run: sh scripts\/verify-clean\.sh/g)].length,
    1,
  )
  assert.match(
    clean,
    /checkRuntime\(\)[^\n]*\nnpm ci --ignore-scripts\nnpm run setup\nnpm test/,
  )
})
