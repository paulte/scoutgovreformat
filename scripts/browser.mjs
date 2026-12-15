import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const assets = new Map([
  ['/index.html', {type:'text/html', body:readFileSync('site/index.html')}],
  ['/style.css', {type:'text/css', body:readFileSync('site/style.css')}],
  ['/app.mjs', {type:'text/javascript', body:readFileSync('site/app.mjs')}],
  ['/csv.mjs', {type:'text/javascript', body:readFileSync('site/csv.mjs')}],
  ['/scout-table.mjs', {type:'text/javascript', body:readFileSync('site/scout-table.mjs')}]
])
const server = createServer((req,res) => {
  if (req.method !== 'GET') return res.writeHead(405).end()
  if (req.url === '/favicon.ico') return res.writeHead(204).end()
  const asset = assets.get(req.url)
  if (!asset) return res.writeHead(404).end()
  res.writeHead(200, {'Content-Type': asset.type+'; charset=utf-8'})
  res.end(asset.body)
})
const browser = await chromium.launch()
try {
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin = 'http://127.0.0.1:'+server.address().port
  // Exercise the fixture server even if this Chromium build does not ask for an icon.
  assert.equal((await fetch(origin+'/favicon.ico')).status,204)
  assert.equal((await fetch(origin+'/index.html?unexpected=1')).status,404)
  assert.equal((await fetch(origin+'/%2e%2e%2fpackage.json')).status,404)
  assert.equal((await fetch(origin+'/index.html',{method:'POST'})).status,405)
  await exercise(origin+'/index.html', false)
  await exercise(pathToFileURL('site/offline.html').href, true)
} finally {
  server.close()
  await browser.close()
}

async function exercise(url, offline) {
  const context = await browser.newContext({offline, serviceWorkers:'block'})
  const errors = []
  const requests = []
  // Chromium can request this fixed URL after the load event. Treat only the
  // browser's exact, body-less favicon GET as load housekeeping.
  const favicon = offline ? null : new URL('/favicon.ico',url).href
  context.on('request', request => {
    if (request.url() === favicon && request.method() === 'GET' &&
        request.resourceType() === 'other' && request.postData() === null) return
    requests.push({url:request.url(), method:request.method(), body:request.postData()})
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.goto(url)
  const allowed = offline ? [url] : [...assets.keys()].map(path => new URL(path,url).href)
  assert.ok(requests.every(request => allowed.includes(request.url) && request.method === 'GET' && request.body === null), 'Unexpected startup request')
  requests.length = 0
  const marker = 'synthetic-'+crypto.randomUUID()
  const html = '<table><thead><tr><th colspan="3">Welcome Activities</th></tr>' +
    '<tr><th>Number</th><th>Name</th><th>Notes</th></tr></thead><tbody>' +
    '<tr><td>007</td><td><a href="https://example.org/profile">&lt;b&gt;'+marker+'&lt;/b&gt;</a>' +
    '<img src="https://example.org/pixel" onerror="window.pasteSideEffect=1">' +
    '<iframe src="https://example.org/frame"></iframe><script>window.pasteSideEffect=1</script></td>' +
    '<td></td></tr><tr><td>008</td><td>Another</td><td>first<br>second</td></tr></tbody></table>'
  async function paste(html, plain) {
    await page.locator('#paste').evaluate((box,formats) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/html',formats.html)
      clipboardData.setData('text/plain',formats.plain)
      box.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
    },{html,plain})
  }
  async function inspect() {
    // SCOUT-1/2: rich clipboard wins over TSV and skips the grouped banner.
    await paste(html,'Number\tName\tNotes\n007\tfallback\t')
    assert.equal(await page.inputValue('#paste'),'')
    assert.deepEqual(await page.locator('article th').allTextContents(),['Number','Name','Notes'])
    assert.equal(await page.locator('article td').count(),6)
    assert.equal(await page.locator('article td').nth(0).textContent(),'007')
    assert.equal(await page.locator('article td').nth(1).textContent(),'<b>'+marker+'</b>')
    assert.equal(await page.locator('article td').nth(2).textContent(),'')
    assert.equal(await page.locator('article td').nth(5).textContent(),'first\nsecond')
    assert.equal(await page.locator('article :is(a,b,img,iframe,script)').count(),0)
    assert.equal(await page.evaluate(()=>typeof window.pasteSideEffect),'undefined')
  }
  async function checkPrivacy() {
    assert.equal(page.url(),url)
    assert.deepEqual(requests,[])
    assert.deepEqual(errors,[])
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length),0)
    assert.deepEqual(await context.storageState({indexedDB:true}),{cookies:[], origins:[]})
  }
  async function cleared() {
    assert.equal(await page.inputValue('#paste'),'')
    assert.equal(await page.inputValue('#query'),'')
    assert.equal(await page.locator('td, #columns label').count(),0)
    assert.equal(await page.isVisible('#workspace'),false)
    assert.ok(!(await page.content()).includes(marker))
  }
  await inspect()
  await page.fill('#query',marker)
  assert.equal(await page.locator('td').count(),3)
  await checkPrivacy()
  const pending = page.waitForEvent('download')
  await page.click('#save')
  const download = await pending
  assert.equal(readFileSync(await download.path(),'utf8'),'Number,Name,Notes\r\n007,<b>'+marker+'</b>,\r\n')
  await checkPrivacy()
  await page.click('#clear')
  await cleared()
  await checkPrivacy()
  // SCOUT-1: literal HTML can arrive as plain text or be entered directly.
  await paste('',html)
  assert.equal(await page.locator('article td').count(),6)
  await page.fill('#paste',html)
  await page.click('#inspect')
  assert.equal(await page.locator('article td').count(),6)
  await checkPrivacy()

  // SCOUT-2/4: reject malformed, non-table and oversize pastes without showing input.
  for (const [input,error] of [
    ['Number,Name\n007,'+marker, /No HTML table/],
    [html+html, /one Scouts table/],
    [html.replace('<td></td>','<td colspan="2"></td>'), /does not match/],
    ['<table><tr><td>x</td></tr></table>', /missing its column headers/],
    ['x'.repeat(12*1024*1024+1),/too large/],
    ['<table><tr><th>A</th><th>B</th></tr>'+ '<tr><td>x</td><td>y</td></tr>'.repeat(125000)+'</table>',/too many cells/],
  ]) {
    await paste('',input)
    assert.match(await page.locator('#error').textContent(),error)
    assert.ok(!(await page.locator('#error').textContent()).includes(marker))
    await cleared()
  }
  await page.click('#sample')
  await page.fill('#query','Bristol')
  assert.equal(await page.locator('article tr').count(),3)
  await inspect()
  await checkPrivacy()
  await page.goto('about:blank')
  await page.goBack()
  await cleared()
  assert.ok(requests.every(request => allowed.includes(request.url) && request.method === 'GET' && request.body === null))
  assert.deepEqual(errors,[])
  await context.close()
  console.log('VERIFY-3 passed',offline ? 'disconnected HTML' : 'local HTTP')
}
