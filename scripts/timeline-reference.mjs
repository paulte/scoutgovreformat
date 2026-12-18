import assert from 'node:assert/strict'
import {
  asOf,
  clipboardHtml,
  colors,
  columns,
  expected,
  expectedReview,
} from '../test/fixtures/governance-reference.mjs'

export async function checkTimelineReference(browser, url) {
  const context = await browser.newContext({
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
      ...['style.css', 'app.bundle.mjs', 'favicon.ico'].map(
        (path) => new URL(path, url).href,
      ),
    ]
    context.on('request', (request) => {
      if (!/^https?:/i.test(request.url())) return
      if (
        request.url() === allowed.at(-1) &&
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
        items.map((row) => [...row.cells].map((cell) => cell.innerText)),
      )
    assert.deepEqual(
      await table.locator('thead button').allTextContents(),
      columns,
    )
    assert.deepEqual(
      await cells(),
      expected,
      'REF-4 / REPORT-5: exact timeline outcomes, with shared renewals only once',
    )
    assert.equal(
      await table.locator('th[aria-sort="ascending"] button').innerText(),
      'How far away',
    )
    assert.deepEqual(
      await rows
        .locator('time')
        .evaluateAll((dates) => dates.map((date) => date.dateTime)),
      ['2025-12-31', '2025-12-31', '2026-01-01', '2026-04-03', '2026-07-03'],
    )
    const basis = rows.locator('td > details')
    assert.equal(await basis.count(), expected.length)
    assert.equal(await rows.locator('td > details[open]').count(), 0)
    assert.deepEqual(
      await basis.locator(':scope > summary').allTextContents(),
      expected.map(() => 'Explanation'),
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
    const windowSort = table.getByRole('button', {
      name: 'Due Window',
      exact: true,
    })
    await windowSort.click()
    await windowSort.click()
    assert.deepEqual(
      (await cells()).map((row) => row[columns.indexOf('Due Window')]),
      [
        'Within half a year',
        'Within the quarter',
        'Within the month',
        'Overdue',
        'Overdue',
      ],
    )
    const sort = table.getByRole('button', {
      name: 'How far away',
      exact: true,
    })
    await sort.click()
    await sort.click()
    assert.deepEqual(
      await rows
        .locator('time')
        .evaluateAll((dates) => dates.map((date) => date.dateTime)),
      ['2026-07-03', '2026-04-03', '2026-01-01', '2025-12-31', '2025-12-31'],
    )
    const duePicker = table.getByRole('combobox', {
      name: 'Filter How far away',
    })
    await duePicker.selectOption({ label: '03/04/2026 92 days away' })
    assert.equal(await rows.count(), 1)
    await duePicker.selectOption('search')
    const dueFilter = table.getByRole('searchbox', {
      name: 'Search How far away',
    })
    await dueFilter.fill('03/04/2026')
    assert.equal(await rows.count(), 1)
    await dueFilter.fill('92 days away')
    assert.equal(await rows.count(), 1)
    await duePicker.selectOption('')
    await table
      .getByRole('combobox', { name: 'Filter Name' })
      .selectOption({ label: 'Alex Example' })
    assert.deepEqual(await cells(), expected.slice(0, 2))
    const paste = page.getByRole('textbox', { name: 'Paste your data here' })
    assert.equal(await paste.inputValue(), '')
    await page.getByRole('button', { name: 'Clear data', exact: true }).click()
    assert.equal(
      await rows.count(),
      0,
      'REPORT-1: Clear data removes the timeline',
    )
    assert.equal(await page.locator('#workspace').isHidden(), true)
    assert.equal(await paste.inputValue(), '')
    assert.equal(await page.locator('#review-list li').count(), 0)
    assert.deepEqual(network, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}
