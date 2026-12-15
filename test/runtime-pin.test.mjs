import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { assertRuntime, checkRuntime } from '../scripts/check-runtime.mjs'

test('TOOLCHAIN-1: the verification runtime matches the exact repository pin', () => {
  checkRuntime()
})

test('TOOLCHAIN-2: wrong, floating and missing runtime versions fail closed', () => {
  assert.throws(() => assertRuntime('26.15.0\n', '26.15.1'), /Expected Node 26\.15\.0/)
  for (const value of ['26', '26.x', '>=26.0.0', 'node', '']) {
    assert.throws(() => assertRuntime(value, '26.15.0'), /Expected an exact Node version/)
  }
})

test('TOOLCHAIN-3: CI consumes the pin and the same clean entry point on Linux and macOS', () => {
  const workflow = readFileSync(new URL('../.github/workflows/release.yml', import.meta.url), 'utf8')
  const clean = readFileSync(new URL('../scripts/verify-clean.sh', import.meta.url), 'utf8')
  assert.equal([...workflow.matchAll(/node-version-file: ['"]?\.nvmrc['"]?/g)].length, 2)
  assert.doesNotMatch(workflow, /^\s*node-version:/m)
  assert.equal([...workflow.matchAll(/run: sh scripts\/verify-clean\.sh/g)].length, 2)
  assert.match(clean, /checkRuntime\(\)[^\n]*\nnpm ci --ignore-scripts\nnpm run setup\nnpm test/)
})
