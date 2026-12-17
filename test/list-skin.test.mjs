import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { withStage, withStageServer } from '../scripts/shipped-files.mjs'

test('built hosted list skin fits the viewport and retains readable urgency and focus', async () => {
  await withStage([], (stage) => withStageServer(stage, checkSkin))
})

async function checkSkin(url) {
  const browser = await chromium.launch()
  try {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
      })
      try {
        const page = await context.newPage()
        await page.goto(url)
        await page.keyboard.press('Tab')
        const debug = page.locator('#debug-toggle')
        assert.equal(
          await debug.evaluate((el) => el.matches(':focus-visible')),
          true,
        )
        assert.equal(
          await debug.evaluate((el) => getComputedStyle(el).outlineStyle),
          'solid',
        )
        assert.ok(
          (await debug.boundingBox()).height >= (width === 390 ? 44 : 36),
        )
        assert.ok((await page.locator('#paste').boundingBox()).width < width)

        // Styling contract only; the independent timeline tests exercise real rendering.
        await page.evaluate(() => {
          const section = document.createElement('section')
          section.className = 'governance-timeline'
          section.id = 'skin-test-fixture'
          const scroller = document.createElement('article')
          scroller.className = 'timeline-scroll'
          const table = document.createElement('table')
          table.className = 'timeline-table'
          const heading = document.createElement('th')
          heading.textContent = 'Due window'
          table.createTHead().insertRow().append(heading)
          const body = table.createTBody()
          for (const [urgency, label] of [
            ['red', 'Overdue'],
            ['orange', 'Within the month'],
            ['green', 'Within a year'],
            ['', 'Date unknown'],
          ]) {
            const row = body.insertRow()
            if (urgency) row.dataset.urgency = urgency
            row.insertCell().textContent = label
          }
          scroller.append(table)
          section.append(scroller)
          document.querySelector('main').append(section)
        })

        const scroller = page.locator('#skin-test-fixture .timeline-scroll')
        const scrolls = await scroller.evaluate(
          (el) => el.scrollWidth > el.clientWidth,
        )
        assert.equal(scrolls, width === 390)
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        )
        assert.equal(
          await page
            .locator('#skin-test-fixture .timeline-table th')
            .evaluate((el) => getComputedStyle(el).position),
          'sticky',
        )
        const paints = await page
          .locator('#skin-test-fixture .timeline-table tbody tr')
          .evaluateAll((rows) =>
            rows.map((row) => {
              const { color, backgroundColor } = getComputedStyle(row)
              return { color, backgroundColor, label: row.textContent }
            }),
          )
        assert.deepEqual(
          paints.map((row) => row.label),
          ['Overdue', 'Within the month', 'Within a year', 'Date unknown'],
        )
        assert.deepEqual(
          paints.map((row) => row.backgroundColor),
          [
            'rgb(252, 232, 232)',
            'rgb(255, 240, 216)',
            'rgb(232, 245, 236)',
            'rgba(0, 0, 0, 0)',
          ],
        )
        for (const row of paints.slice(0, 3)) {
          assert.ok(contrast(row.color, row.backgroundColor) >= 4.5)
        }
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
}

function contrast(a, b) {
  const luminance = (value) =>
    value
      .match(/\d+/g)
      .map(Number)
      .reduce((sum, channel, i) => {
        const fraction = channel / 255
        const linear =
          fraction <= 0.04045
            ? fraction / 12.92
            : ((fraction + 0.055) / 1.055) ** 2.4
        return sum + linear * [0.2126, 0.7152, 0.0722][i]
      }, 0)
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
