import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { parse } from 'parse5'
import '../build.mjs'
const read = (name) => readFileSync('site/' + name, 'utf8')

function* elements(node) {
  if (node.tagName) yield node
  for (const child of node.childNodes ?? []) yield* elements(child)
  if (node.content) yield* elements(node.content)
}

const attributes = ({ attrs }) =>
  Object.fromEntries(attrs.map(({ name, value }) => [name, value]))

test('PRIV-1 browser code avoids network, persistence and logging APIs', () => {
  for (const file of ['index.html', '_headers']) {
    assert.match(read(file), /connect-src 'none'/)
    assert.match(read(file), /form-action 'none'/)
    assert.match(read(file), /worker-src blob:/)
    assert.match(read(file), /frame-src 'none'/)
  }
  for (const file of [
    'app.mjs',
    'import-summary.mjs',
    'timeline-view.mjs',
    'governance-timeline.mjs',
    'scout-table.mjs',
    'scout-worker.mjs',
    'worker-client.mjs',
  ])
    assert.doesNotMatch(
      read(file),
      /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|console|cookie|serviceWorker)\b/,
    )
  // A user-initiated paste event may read its own data, but not the system clipboard.
  assert.doesNotMatch(
    read('app.bundle.mjs'),
    /\bnavigator\s*(?:\.\s*clipboard|\[\s*['"]clipboard['"]\s*\])/,
  )
  assert.match(read('index.html'), /<textarea[^>]+spellcheck="false"/)
})

test('PRIV-1 Scouts import parses as data without DOM HTML insertion', () => {
  assert.match(
    read('scout-table.mjs'),
    /import \{[^}]*parseFragment[^}]*\} from 'parse5'/,
  )
  for (const file of [
    'app.mjs',
    'import-summary.mjs',
    'timeline-view.mjs',
    'governance-timeline.mjs',
    'scout-table.mjs',
    'scout-worker.mjs',
    'worker-client.mjs',
  ]) {
    assert.doesNotMatch(
      read(file),
      /\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|DOMParser/,
    )
  }
  assert.match(
    read('timeline-view.mjs'),
    /td\.textContent = String\(get\(row\)\)/,
  )
})

test('PRIV-2 the hosted page loads only the built app and stylesheet', () => {
  const tags = [...elements(parse(read('index.html')))]
  assert.deepEqual(
    tags.filter(({ tagName }) => tagName === 'script').map(attributes),
    [{ type: 'module', src: './app.bundle.mjs' }],
  )
  assert.deepEqual(
    tags.filter(({ tagName }) => tagName === 'link').map(attributes),
    [{ rel: 'stylesheet', href: './style.css' }],
  )
  new Script(read('app.bundle.mjs'))
})

test('SCOUT-5 member data is view-only and no app download is advertised', () => {
  const html = read('index.html')
  assert.doesNotMatch(html, /<a[^>]*\bdownload\b|offline\.html/)
  assert.doesNotMatch(html.split('id="workspace"')[1], /\bdownload\b/i)
  assert.doesNotMatch(
    read('app.mjs'),
    /createObjectURL|new Blob|\.download\s*=/,
  )
})

test('SAFE-4 only pinned build output becomes executable worker source', () => {
  const client = read('worker-client.mjs')
  assert.match(client, /new Blob\(\[SCOUT_WORKER_SOURCE\]/)
  assert.match(
    client,
    /worker\.postMessage\(\{\s*input,\s*asOf,\s*debug:\s*Boolean\(progress\)\s*\}\)/,
  )
  assert.match(client, /worker\?\.terminate\(\)/)
  assert.match(read('scout-worker.mjs'), /error instanceof InputError/)
  assert.match(read('app.mjs'), /cancelInspection\?\.\(\)/)
})
