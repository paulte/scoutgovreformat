import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectMarkdown } from '../scripts/check-docs.mjs'

const exists = (s) => new Set(['README.md', 'docs', 'docs/two words.md']).has(s)
test('MERGE-2 checks repository paths, including encoded spaces and fragments', () => {
  assert.deepEqual(
    inspectMarkdown(
      '[one](../README.md#intro) [two](<two words.md>) [three](two%20words.md) [docs](../docs/) [web](https://example.test)',
      'docs/one.md',
      exists,
    ),
    [],
  )
  const result = inspectMarkdown(
    '[no](../missing.md) [escape](../../no.md) [bad](%ZZ)',
    'docs/one.md',
    exists,
  )
  assert.equal(result.length, 3)
  assert.match(result[0], /broken repository link/)
  assert.match(result[1], /broken repository link/)
  assert.match(result[2], /invalid link encoding/)
})
test('MERGE-2 detects structural mistakes but ignores fenced examples', () => {
  const sample =
    '~~~md\n[example](missing.md)\n=======\n~~~\n<<<<<<< conflict\n~~~'
  const result = inspectMarkdown(sample, 'README.md', exists)
  assert.equal(result.length, 2)
  assert.match(result[0], /unresolved merge conflict/)
  assert.match(result[1], /unclosed Markdown fence/)
})
test('MERGE-1 the public verify job fails explicitly if verification is disabled', () => {
  const yaml = readFileSync('.github/workflows/release.yml', 'utf8')
  assert.match(
    yaml,
    /verify:\n[^\n]*\n\s+if: github\.event\.repository\.private == false/,
  )
  assert.match(
    yaml,
    /Require verification to be enabled[\s\S]*?ACTIONS_SPEND_BLOCKED != 'true'[\s\S]*?exit 1/,
  )
  assert.match(
    JSON.parse(readFileSync('package.json')).scripts.test,
    /node scripts\/check-docs\.mjs/,
  )
})
test('MERGE-3 Renovate owns rebasing its dependency branches', () => {
  assert.equal(
    JSON.parse(readFileSync('renovate.json', 'utf8')).rebaseWhen,
    'behind-base-branch',
  )
})
