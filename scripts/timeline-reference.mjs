import assert from 'node:assert/strict'
import {
  asOf,
  clipboardHtml,
  colors,
  columns,
  expected,
  expectedReview,
} from '../test/fixtures/governance-reference.mjs'

export async function checkTimelineReference(browser, url, offline) {
  const context = await browser.newContext({
    offline,
    serviceWorkers: 'block',
    timezoneId: 'Europe/London',
  })
  try {
    const page = await context.newPage()
    const network = []
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    const allowed = [
      url,
      ...(offline
        ? []
        : ['style.css', 'app.bundle.mjs', 'favicon.ico'].map(
            (path) => new URL(path, url).href,
          )),
    ]
    context.on('request', (request) => {
      if (!/^https?:/i.test(request.url())) return
      if (
        request.url() === allowed.at(-1) &&
        !offline &&
        request.method() === 'GET' &&
        request.resourceType() === 'other' &&
        request.postData() === null
      )
        return
      network.push([request.url(), request.method(), request.postData()])
    })
    await page.clock.setFixedTime(new Date(asOf + 'T12:00:00Z'))
    await page.goto(url)
    assert.ok(
      network.every(
        ([address, method, data]) =>
          allowed.includes(address) && method === 'GET' && data === null,
      ),
      'The staged page made an unexpected startup request',
    )
    network.length = 0
    await page.locator('#paste').evaluate((element, html) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/html', html)
      if (
        element.dispatchEvent(
          new ClipboardEvent('paste', {
            bubbles: true,
            cancelable: true,
            clipboardData,
          }),
        )
      )
        throw new Error('Paste was not handled')
    }, clipboardHtml)
    const table = page.locator('#timeline')
    await table
      .locator('tbody tr')
      .first()
      .waitFor({ state: 'visible', timeout: 10000 })
    const rows = table.locator('tbody tr')
    const cells = () =>
      rows.evaluateAll((items) =>
        items.map((row) =>
          [...row.cells].map((cell) =>
            [...cell.childNodes]
              .filter((node) => node.nodeType === Node.TEXT_NODE)
              .map((node) => node.textContent)
              .join(''),
          ),
        ),
      )
    assert.deepEqual(
      await table.locator('thead button').allTextContents(),
      columns,
    )
    assert.deepEqual(await cells(), expected)
    const basis = rows.locator('td > details')
    assert.equal(await basis.count(), expected.length)
    assert.equal(await rows.locator('td > details[open]').count(), 0)
    assert.deepEqual(
      await basis.locator(':scope > summary').allTextContents(),
      expected.map(() => 'Basis'),
    )
    assert.deepEqual(
      await rows.evaluateAll((items) =>
        items.map((row) => row.dataset.urgency),
      ),
      colors,
    )
    const backgrounds = await rows.evaluateAll((items) =>
      items.map((row) => getComputedStyle(row).backgroundColor),
    )
    assert.notEqual(backgrounds[0], backgrounds[2])
    assert.notEqual(backgrounds[0], backgrounds[4])
    assert.notEqual(backgrounds[2], backgrounds[4])
    assert.ok(backgrounds.every((color) => color !== 'rgba(0, 0, 0, 0)'))
    assert.deepEqual(
      await page.locator('#review-list li').allTextContents(),
      expectedReview.map((issue) => issue.join(' · ')),
    )
    const sort = table.getByRole('button', {
      name: 'Days until Due',
      exact: true,
    })
    await sort.click()
    await sort.click()
    assert.deepEqual(
      (await cells()).map((row) => row[columns.indexOf('Days until Due')]),
      ['183', '92', '0', '-1', '-1'],
    )
    await table
      .getByRole('searchbox', { name: 'Filter Name' })
      .fill('Alex Example')
    assert.deepEqual(await cells(), expected.slice(0, 2))
    assert.equal(await page.locator('#paste').inputValue(), '')
    assert.deepEqual(network, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}
