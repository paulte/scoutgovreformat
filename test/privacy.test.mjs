import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
import '../offline.mjs'
const read = name => readFileSync('site/'+name,'utf8')

test('PRIV-1 browser code avoids network, persistence and logging APIs', () => {
  for (const file of ['index.html','_headers','offline.html']) {
    assert.match(read(file), /connect-src 'none'/)
    assert.match(read(file), /form-action 'none'/)
  }
  assert.doesNotMatch(read('offline.html'), /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|console|cookie|serviceWorker|clipboard)\b/)
  assert.match(read('index.html'), /<textarea[^>]+spellcheck="false"/)
})

test('PRIV-2 standalone edition has matching integrity hashes and no external assets', () => {
  const html = read('offline.html')
  assert.doesNotMatch(html, / (src|href)=/)
  for (const tag of ['script','style']) {
    const body = html.split('<'+tag)[1].split('</'+tag+'>')[0].replace(/^[^>]*>/,'')
    assert.ok(html.includes('sha256-'+createHash('sha256').update(body).digest('base64')))
    if (tag === 'script') new Script(body)
  }
})
