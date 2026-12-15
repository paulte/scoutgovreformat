import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const assets = new Map([
  ['/index.html','text/html'], ['/style.css','text/css'],
  ['/app.mjs','text/javascript'], ['/csv.mjs','text/javascript']
])
const server = createServer((req,res) => {
  const type = assets.get(req.url)
  if (!type) return res.writeHead(404).end()
  res.writeHead(200, {'Content-Type': type+'; charset=utf-8'})
  res.end(readFileSync('site'+req.url))
})
const browser = await chromium.launch()
try {
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin = 'http://127.0.0.1:'+server.address().port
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
  context.on('request', request => requests.push(request.url()))
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.goto(url)
  const allowed = offline ? [url] : [...assets.keys()].map(path => new URL(path,url).href)
  assert.ok(requests.every(request => allowed.includes(request)), 'Unexpected startup request')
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
  await page.click('#clear')
  await cleared()
  await checkPrivacy()
  await inspect()
  await page.goto('about:blank')
  await page.goBack()
  await cleared()
  assert.ok(requests.every(request => allowed.includes(request)))
  assert.deepEqual(errors,[])
  await context.close()
  console.log('VERIFY-3 passed',offline ? 'disconnected HTML' : 'local HTTP')
}
