import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Script } from 'node:vm'
import '../offline.mjs'
const read = (name) => readFileSync('site/' + name, 'utf8')

test('PRIV-1 browser code avoids network, persistence and logging APIs', () => {
  for (const file of ['index.html', '_headers', 'offline.html']) {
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
    read('offline.html'),
    /\bnavigator\s*(?:\.\s*clipboard|\[\s*['"]clipboard['"]\s*\])/,
  )
  assert.match(read('index.html'), /<textarea[^>]+spellcheck="false"/)
})

test('PRIV-2 standalone edition has matching integrity hashes and no external assets', () => {
  const html = read('offline.html')
  assert.doesNotMatch(html, / (src|href)=/)
  for (const tag of ['script', 'style']) {
    const body = html
      .split('<' + tag)[1]
      .split('</' + tag + '>')[0]
      .replace(/^[^>]*>/, '')
    assert.ok(
      html.includes(
        'sha256-' + createHash('sha256').update(body).digest('base64'),
      ),
    )
    if (tag === 'script') new Script(body)
  }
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

test('PRIV-2 the HTTP and disconnected editions run the exact same built script', () => {
  const html = read('offline.html')
  const [, script] =
    html.match(/<script type="module">([\s\S]+?)<\/script>/) ?? []
  assert.equal(script, read('app.bundle.mjs'))
  assert.match(read('index.html'), /src="\.\/app\.bundle\.mjs"/)
})

test('SCOUT-5 member data is view-only; the standalone app link is still present', () => {
  const html = read('index.html')
  assert.match(html, /<a id="offline" download href="\.\/offline\.html">/)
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
