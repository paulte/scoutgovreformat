import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { checkClipboardCapacity } from './benchmark-clipboard.mjs'
import { withStage } from './shipped-files.mjs'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { checkKeyboardJourney } from './keyboard-journey.mjs'

const [mode, ...rest] = process.argv.slice(2)
if (mode === '--webkit-journey') {
  await withStage(rest, ({ offlinePath }) => runWebKitJourney(offlinePath))
} else {
  await withStage(process.argv.slice(2), run)
}

async function runWebKitJourney(offlinePath) {
  const browser = await webkit.launch()
  try {
    await checkKeyboardJourney(browser, pathToFileURL(offlinePath).href, true)
  } finally {
    await browser.close()
  }
}

async function run({ assets, headers, offlinePath }) {
  const server = createServer((req, res) => {
    if (req.method !== 'GET') return res.writeHead(405, headers).end()
    if (req.url === '/favicon.ico') return res.writeHead(204, headers).end()
    const asset = assets.get(req.url === '/' ? '/index.html' : req.url)
    if (!asset) return res.writeHead(404, headers).end()
    res.writeHead(200, {
      ...headers,
      'Content-Type': asset.type + '; charset=utf-8',
    })
    res.end(asset.body)
  })
  const browser = await chromium.launch()
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + server.address().port
    // SHIP-1/2: check the response bytes and effective headers, not source files.
    for (const [path, { body, type }] of [
      ...assets,
      ['/', assets.get('/index.html')],
    ]) {
      const response = await fetch(origin + path)
      assert.equal(response.status, 200)
      assert.equal(
        response.headers.get('content-type'),
        type + '; charset=utf-8',
      )
      for (const [name, value] of Object.entries(headers))
        assert.equal(response.headers.get(name), value)
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), body)
    }
    for (const [path, status, method] of [
      ['/_headers', 404],
      ['/favicon.ico', 204],
      ['/index.html?unexpected=1', 404],
      ['/%2e%2e%2fpackage.json', 404],
      ['/index.html', 405, 'POST'],
    ]) {
      const response = await fetch(origin + path, { method })
      assert.equal(response.status, status)
      for (const [name, value] of Object.entries(headers))
        assert.equal(response.headers.get(name), value)
    }
    await checkKeyboardJourney(browser, origin + '/', false)
    await checkKeyboardJourney(browser, pathToFileURL(offlinePath).href, true)
    await exercise(browser, origin + '/', false)
    await exercise(browser, pathToFileURL(offlinePath).href, true)
    await checkClipboardCapacity(browser, offlinePath)
    console.log('CAP-1/2 passed: disconnected clipboard capacity boundaries')
    console.log('SHIP-3 passed: HTTP with staged policy and disconnected HTML')
    if (process.platform === 'darwin') await runWebKitJourney(offlinePath)
  } finally {
    server.close()
    await browser.close()
  }
}

async function exercise(browser, url, offline) {
  const context = await browser.newContext({ offline, serviceWorkers: 'block' })
  const errors = []
  const requests = []
  // Chromium can request this fixed URL after the load event. Treat only the
  // browser's exact, body-less favicon GET as load housekeeping.
  const favicon = offline ? null : new URL('/favicon.ico', url).href
  const workerPrefix = 'blob:' + (offline ? 'null' : new URL(url).origin) + '/'
  context.on('request', (request) => {
    // Chromium reports the same-document worker's opaque blob load. This is
    // browser-local, not an HTTP request; still reject all external traffic.
    if (
      request.url().startsWith(workerPrefix) &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
        request.url().slice(workerPrefix.length),
      ) &&
      request.method() === 'GET' &&
      request.postData() === null
    )
      return
    if (
      request.url() === favicon &&
      request.method() === 'GET' &&
      request.resourceType() === 'other' &&
      request.postData() === null
    )
      return
    requests.push({
      url: request.url(),
      method: request.method(),
      body: request.postData(),
    })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto(url)
  const allowed = offline
    ? [url]
    : [
        url,
        ...['/style.css', '/app.bundle.mjs'].map(
          (path) => new URL(path, url).href,
        ),
      ]
  assert.ok(
    requests.every(
      (request) =>
        allowed.includes(request.url) &&
        request.method === 'GET' &&
        request.body === null,
    ),
    'Unexpected startup request',
  )
  requests.length = 0
  const marker = 'synthetic-' + crypto.randomUUID()
  const html =
    '<table><thead><tr><th colspan="5">Welcome Activities</th></tr>' +
    '<tr><th>Number</th><th>Name</th><th>Notes</th><th>Role</th><th>Start Date</th></tr></thead><tbody>' +
    '<tr><td>007</td><td><a href="https://example.org/profile">&lt;b&gt;' +
    marker +
    '&lt;/b&gt;</a>' +
    '<img src="https://example.org/pixel" onerror="window.pasteSideEffect=1">' +
    '<iframe src="https://example.org/frame"></iframe><script>window.pasteSideEffect=1</script></td>' +
    '<td></td><td>Team Member</td><td>01/12/2026</td></tr><tr><td>008</td><td>Another</td><td>first<br>second</td><td>Trustee</td><td>09/09/2024</td></tr></tbody></table>'
  async function paste(html, plain, clearImmediately = false) {
    await page.locator('#paste').evaluate(
      (box, formats) => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text/html', formats.html)
        clipboardData.setData('text/plain', formats.plain)
        const allowed = box.dispatchEvent(
          new ClipboardEvent('paste', {
            clipboardData,
            bubbles: true,
            cancelable: true,
          }),
        )
        if (allowed) throw Error('Paste must cancel native textarea insertion.')
        if (formats.clearImmediately) document.getElementById('clear').click()
      },
      { html, plain, clearImmediately },
    )
  }
  async function inspect() {
    // INSPECT-1/2: paste alone runs the worker and locates the real header.
    await paste(html, 'Number\tName\tNotes\n007\tfallback\t')
    assert.equal(await page.inputValue('#paste'), '')
    assert.equal(await page.locator('#error').textContent(), '')
    await page.locator('#workspace').waitFor({ state: 'visible' })
    assert.match(
      await page.locator('#name').textContent(),
      /validated: 2 rows and 5 columns\. 2 people identified/,
    )
    assert.deepEqual(await page.locator('article th').allTextContents(), [
      'Number',
      'Name',
      'Notes',
      'Role',
      'Start Date',
    ])
    assert.equal(await page.locator('article td').count(), 10)
    assert.equal(await page.locator('article td').nth(0).textContent(), '007')
    assert.equal(
      await page.locator('article td').nth(1).textContent(),
      '<b>' + marker + '</b>',
    )
    assert.equal(await page.locator('article td').nth(2).textContent(), '')
    assert.equal(
      await page.locator('article td').nth(7).textContent(),
      'first\nsecond',
    )
    assert.equal(
      await page.locator('article :is(a,b,img,iframe,script)').count(),
      0,
    )
    assert.equal(
      await page.evaluate(() => typeof window.pasteSideEffect),
      'undefined',
    )
  }
  async function checkPrivacy() {
    assert.equal(page.url(), url)
    assert.deepEqual(requests, [])
    assert.deepEqual(errors, [])
    assert.equal(
      await page.evaluate(() => localStorage.length + sessionStorage.length),
      0,
    )
    assert.deepEqual(await context.storageState({ indexedDB: true }), {
      cookies: [],
      origins: [],
    })
  }
  async function cleared() {
    assert.equal(await page.inputValue('#paste'), '')
    assert.equal(await page.inputValue('#query'), '')
    assert.equal(await page.locator('td, #columns label').count(), 0)
    assert.equal(await page.isVisible('#workspace'), false)
    assert.ok(!(await page.content()).includes(marker))
  }
  // DEBUG-1/2/3: default, positive proof, rejection and erasure in both editions.
  const debug = page.locator('#debug-toggle')
  const lines = page.locator('#debug-log > li')
  async function debugOff() {
    assert.equal(await debug.getAttribute('aria-expanded'), 'false')
    assert.equal(await page.isVisible('#debug-log'), false)
    assert.equal(await lines.count(), 0)
  }
  assert.equal(await page.locator('#inspect').count(), 0)
  // REPORT-1/4/6: verify the actual shipped reporting view, not the legacy preview.
  const reportHtml =
    '<table><tr><th>Number</th><th>Name</th><th>Role</th><th>Start Date</th><th>Declaration</th></tr>' +
    '<tr><td>101</td><td>Zed Example</td><td>Leader</td><td>01/12/2026</td><td>❌</td></tr>' +
    '<tr><td>102</td><td>Ada Example</td><td>Leader</td><td>02/12/2026</td><td>❌</td></tr></table>'
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'))
  await paste('', reportHtml)
  await page.locator('#workspace').waitFor({ state: 'visible' })
  assert.equal(
    await page.locator('#sample,#structure,#columns,#query').count(),
    0,
  )
  const headings = [
    'Window Ordering',
    'Due Window',
    'Single Unit',
    'Name',
    'Email',
    'Days until Due',
    'Due Date',
    'How far away',
    'Governance type',
    'Requirement',
  ]
  assert.deepEqual(
    await page.locator('thead th button').allTextContents(),
    headings,
  )
  for (const heading of headings) {
    const filter = page.getByRole('searchbox', {
      name: 'Filter ' + heading,
      exact: true,
    })
    await filter.fill('no-synthetic-match')
    assert.equal(await page.locator('tbody tr').count(), 0)
    await filter.fill('')
    const sort = page.getByRole('button', { name: heading, exact: true })
    await sort.focus()
    await sort.press('Enter')
    assert.equal(
      await sort.locator('..').getAttribute('aria-sort'),
      'ascending',
    )
    await sort.press('Enter')
    assert.equal(
      await sort.locator('..').getAttribute('aria-sort'),
      'descending',
    )
  }
  await paste('', reportHtml)
  await page.locator('#workspace').waitFor({ state: 'visible' })
  assert.equal(await page.locator('tbody tr').count(), 2)
  assert.equal(
    await page.locator('tbody tr').first().getAttribute('data-urgency'),
    'orange',
  )
  assert.match(
    await page.locator('tbody tr').first().textContent(),
    /Zed Example/,
  )
  await page.click('#clear')
  assert.equal(await page.locator('tbody tr').count(), 0)
  await checkPrivacy()
  await page.clock.setFixedTime(new Date())

  await debugOff()
  await inspect()
  await debugOff()
  await debug.click()
  await page.evaluate(() => {
    const NativeWorker = window.Worker
    window.Worker = class extends NativeWorker {
      set onmessage(deliver) {
        super.onmessage = (event) => {
          if (event.data.snapshot) {
            window.releaseDebugResult = () => {
              delete window.releaseDebugResult
              window.Worker = NativeWorker
              deliver(event)
            }
          } else deliver(event)
        }
      }
    }
  })
  await paste(html, '')
  const received = lines.filter({ hasText: 'Paste received.' })
  assert.match(
    await received.textContent(),
    new RegExp('Input size: ' + html.length + ' UTF-16 code units'),
  )
  assert.doesNotMatch(await received.textContent(), /validated/i)
  await lines.filter({ hasText: 'Processing row 1 (provisional)' }).waitFor()
  assert.ok(await page.isHidden('#workspace'))
  assert.doesNotMatch(
    await page.locator('#debug-log').textContent(),
    /Validated structure|Import summary/,
  )
  await page.waitForFunction(() => Boolean(window.releaseDebugResult))
  await page.evaluate(() => window.releaseDebugResult())
  await page.locator('#workspace').waitFor({ state: 'visible' })
  await page.fill('#query', marker)
  const log = (await lines.allTextContents()).map((line) => {
    const [stamp, message] = line.split(' INFO ')
    assert.equal(new Date(stamp).toISOString(), stamp)
    return message
  })
  assert.equal(
    log.filter((message) => /^Absorbed 2 data rows in \d+ ms\.$/.test(message))
      .length,
    1,
  )
  assert.deepEqual(
    log.filter((message) => !message.startsWith('Absorbed ')),
    [
      'Paste received. Input size: ' + html.length + ' UTF-16 code units.',
      'Inspection requested.',
      'Input is nonempty and within the size limit.',
      'Processing row 1 (provisional) · 1 unique people · 1 unique person–role pairs · Last row name: <b>' +
        marker +
        '</b>.',
      'Processing row 2 (provisional) · 2 unique people · 2 unique person–role pairs · Last row name: Another.',
      'Table headers and row widths validated.',
      'People, roles and team fields absorbed into the model.',
      'Every source row accounted for exactly once.',
      'Validated structure: 2 data rows · 5 columns.',
      'Preview displayed.',
      'Import summary: 2 appointment rows · 2 unique people · 2 unique person–role pairs · 0 unlinked rows.',
      'Units: Not supplied or ambiguous · Scoped teams: Not supplied or ambiguous.',
      'Role Team Member: 1 unique people · 1 appointment rows.',
      'Role Trustee: 1 unique people · 1 appointment rows.',
    ],
  )
  assert.equal(await page.locator('#debug-log :is(b,img,script,a)').count(), 0)
  await checkPrivacy()
  await debug.click()
  await debugOff()
  assert.equal(await page.locator('td').count(), 5)
  await debug.click()
  await paste('', marker)
  await page.locator('#error').waitFor({ state: 'visible' })
  assert.match(
    await lines.last().textContent(),
    /INFO Table inspection failed\.$/,
  )
  assert.doesNotMatch(
    await page.locator('#debug-log').textContent(),
    new RegExp(marker + '|validated|Absorbed|model built|Preview displayed'),
  )
  assert.deepEqual(
    await lines
      .allTextContents()
      .then((entries) => entries.map((entry) => entry.split(' INFO ')[1])),
    [
      'Paste received. Input size: ' + marker.length + ' UTF-16 code units.',
      'Table inspection failed.',
    ],
  )
  await page.click('#clear')
  await debugOff()
  await inspect()
  await page.fill('#query', marker)
  assert.equal(await page.locator('td').count(), 5)
  await checkPrivacy()
  // SCOUT-3: column selection is only for the on-screen preview.
  await page.getByText('Visible columns').click()
  await page
    .locator('#columns label')
    .filter({ hasText: 'Name' })
    .locator('input')
    .uncheck()
  assert.equal(await page.locator('article td').count(), 4)
  assert.equal(
    await page
      .locator('article th')
      .filter({ hasText: /^Name$/ })
      .count(),
    0,
  )
  // SCOUT-5: no pasted-data export control; the offline app link is separate.
  assert.equal(
    await page.getByRole('button', { name: /download|export/i }).count(),
    0,
  )
  assert.equal(await page.locator('#workspace a[download]').count(), 0)
  await checkPrivacy()
  await page.click('#clear')
  await cleared()
  await checkPrivacy()
  // SCOUT-1: literal HTML can arrive as plain text or be entered directly.
  await paste('', html)
  await page.locator('#workspace').waitFor({ state: 'visible' })
  assert.equal(await page.locator('article td').count(), 10)
  await page.click('#clear')
  await cleared()
  await page.fill('#paste', html)
  assert.equal(await page.isHidden('#workspace'), true)
  assert.equal(await page.locator('#name').textContent(), '')
  await page.click('#clear')
  await checkPrivacy()

  // INSPECT-3/4: reject invalid pastes without showing input.
  for (const [input, error] of [
    ['', /Choose Copy to Clipboard/],
    ['Number,Name\n007,' + marker, /No HTML table/],
    [html + html, /one Scouts table/],
    [html.replace('<td></td>', '<td colspan="2"></td>'), /does not match/],
    [
      '<table><tr><td>x</td></tr></table>',
      /Could not identify the Scouts column headers/,
    ],
    ['x'.repeat(12 * 1024 * 1024 + 1), /too large/],
    [
      '<table><tr><th>Number</th><th>Name</th><th>Role</th><th>Start Date</th></tr>' +
        '<tr><td>007</td><td>Pat</td><td>Member</td><td>01/01/2026</td></tr>'.repeat(
          62500,
        ) +
        '</table>',
      /too many cells/,
    ],
  ]) {
    await paste('', input)
    await page
      .locator('#error')
      .filter({ hasText: error })
      .waitFor({ state: 'visible' })
    assert.match(await page.locator('#error').textContent(), error)
    assert.ok(!(await page.locator('#error').textContent()).includes(marker))
    await cleared()
  }
  await page.click('#sample')
  await page.locator('#workspace').waitFor({ state: 'visible' })
  await page.fill('#query', 'Bristol')
  assert.equal(await page.locator('article tr').count(), 3)
  // VIEW-1–4: inspect source observations independently of the filtered preview.
  const structure = page.locator('#structure')
  const detail = page.locator('#observation')
  await paste(html.replace('<td>008</td>', '<td>007</td>'), '')
  await page.locator('#workspace').waitFor({ state: 'visible' })
  await page.fill('#query', marker)
  assert.equal(await page.locator('article td').count(), 5)
  await structure.locator('summary').click()
  await detail.locator('h3').waitFor({ state: 'visible' })
  assert.ok((await detail.textContent()).includes('<b>' + marker + '</b>'))
  assert.equal(await detail.locator('b, img, script, a').count(), 0)
  assert.match(await detail.textContent(), /Unmapped columns/)
  assert.match(await detail.textContent(), /Competing identity/)
  await page.click('#same-person')
  assert.match(await detail.textContent(), /Trustee/)
  assert.equal(await page.locator('article').getByText('Trustee').count(), 0)
  assert.equal(await page.inputValue('#query'), marker)
  await page.click('#next-problem')
  assert.equal(await page.inputValue('#source-row'), '1')
  await page.fill('#source-row', '3')
  await page.click('#show-row')
  assert.equal(
    await page
      .locator('#source-row')
      .evaluate((input) => input.validity.rangeOverflow),
    true,
  )
  assert.match(await detail.textContent(), /Source row 1/)
  await page.fill('#source-row', '2')
  await page.click('#show-row')
  assert.match(await detail.textContent(), /Source row 2/)
  await checkPrivacy()
  await debugOff()
  await page.click('#clear')
  await cleared()
  assert.equal(await detail.textContent(), '')
  await paste(html.replace('<td>007</td>', '<td></td>'), '')
  await page.locator('#workspace').waitFor({ state: 'visible' })
  await structure.locator('summary').click()
  await detail.locator('h3').waitFor({ state: 'visible' })
  assert.match(await detail.textContent(), /Unlinked/)
  assert.ok(await page.isDisabled('#same-person'))
  await checkPrivacy()
  // MODEL-1/2: two role rows with the same Number are one person.
  await paste(html.replace('<td>008</td>', '<td>007</td>'), '')
  await page.locator('#workspace').waitFor({ state: 'visible' })
  assert.match(
    await page.locator('#name').textContent(),
    /2 rows and 5 columns\. 1 person identified/,
  )
  assert.equal(await detail.textContent(), '')
  await inspect()
  await checkPrivacy()
  await debug.click()
  await page.goto('about:blank')
  await page.goBack()
  await debugOff()
  await cleared()
  assert.ok(
    requests.every(
      (request) =>
        allowed.includes(request.url) &&
        request.method === 'GET' &&
        request.body === null,
    ),
  )
  assert.deepEqual(errors, [])
  requests.length = 0 // The verified back-navigation reload starts a fresh monitoring window.
  // SAFE-3: Clear must still work while an actual inspection is outstanding.
  await paste(html, '', true)
  await cleared()
  await inspect()
  await checkPrivacy()
  await page.click('#clear')

  // SAFE-2/3: a worker stuck indefinitely is terminated, without a preview.
  await page.clock.install()
  await page.evaluate(() => {
    window.timedOutWorkerTerminated = false
    window.Worker = class {
      postMessage() {}
      terminate() {
        window.timedOutWorkerTerminated = true
      }
    }
  })
  await debug.click()
  await paste(html, '')
  await page.clock.fastForward(10100)
  await page
    .locator('#error')
    .filter({ hasText: /took too long/ })
    .waitFor({ state: 'visible' })
  assert.equal(await page.evaluate(() => window.timedOutWorkerTerminated), true)
  assert.match(
    await lines.last().textContent(),
    /INFO Inspector stopped before completion\.$/,
  )
  await cleared()
  await checkPrivacy()
  await context.close()
  console.log('VERIFY-3 passed', offline ? 'disconnected HTML' : 'local HTTP')
}
