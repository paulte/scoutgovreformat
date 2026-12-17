import assert from 'node:assert/strict'
import test from 'node:test'
import { docsOnlyContinuation } from '../scripts/docs-only-continuation.mjs'

const a = 'a'.repeat(40)
const b = 'b'.repeat(40)
const c = 'c'.repeat(40)

test('continuation checks every first-parent edge, not the net diff', () => {
  const edges = []
  const git = ([command, base, head]) => {
    if (command === 'rev-list') return [c, b, a].join('\n') + '\n'
    edges.push([base, head])
    return 'true\n'
  }
  assert.equal(docsOnlyContinuation(a, c, git), true)
  assert.deepEqual(edges, [
    [b, c],
    [a, b],
  ])
  assert.equal(
    docsOnlyContinuation(a, c, ([command, base]) => {
      if (command === 'rev-list') return [c, b, a].join('\n') + '\n'
      return base === b ? 'true\n' : 'false\n'
    }),
    false,
  )
})

test('incomplete, unrelated, overlong, malformed or uncertain proof fails closed', () => {
  for (const chain of [
    [b, a],
    [c, b],
    [c, c, a],
    [c, 'not-a-commit', a],
    [c, ...'def012345'.split('').map((char) => char.repeat(40)), a],
  ]) {
    assert.equal(
      docsOnlyContinuation(a, c, () => chain.join('\n') + '\n'),
      false,
    )
  }
  assert.equal(
    docsOnlyContinuation(a, c, () => {
      throw Error('incomplete Git object graph')
    }),
    false,
  )
  assert.equal(
    docsOnlyContinuation(a, a, () => assert.fail('same SHA needs no proof')),
    true,
  )
})
