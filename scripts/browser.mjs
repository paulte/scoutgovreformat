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
  ['/csv.mjs', {type:'text/javascript', body:readFileSync('site/csv.mjs')}]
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
  const csv = 'id,name\n007,<b>'+marker+'</b>\n008,Another'
  async function inspect() {
    await page.fill('#paste',csv)
    await page.click('#inspect')
    assert.equal(await page.inputValue('#paste'),'')
    assert.equal(await page.locator('td').count(),4)
    assert.equal(await page.locator('td b').count(),0)
    assert.equal(await page.locator('td').nth(1).textContent(),'<b>'+marker+'</b>')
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
  assert.equal(await page.locator('td').count(),2)
  await checkPrivacy()
  const pending = page.waitForEvent('download')
  await page.click('#save')
  const download = await pending
  assert.equal(readFileSync(await download.path(),'utf8'),'id,name\r\n007,<b>'+marker+'</b>\r\n')
  await checkPrivacy()
  await page.click('#clear')
  await cleared()
  await checkPrivacy()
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
