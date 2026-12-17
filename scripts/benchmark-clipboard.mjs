import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { withStage, withStageServer } from './shipped-files.mjs'
import { maxCells, maxInput } from '../site/input-limits.mjs'

const fixture = readFileSync(
  new URL(
    '../test/fixtures/scouts-grouped-header-synthetic.html',
    import.meta.url,
  ),
  'utf8',
)
const head = fixture.match(/<thead[\s\S]*?<\/thead>/i)?.[0]
assert.ok(head, 'Expected synthetic grouped headings')
const countCells = (html) => [...html.matchAll(/<t[hd](?=[\s>])/gi)].length
const template = fixture.match(/<tbody>(<tr>[\s\S]*?<\/tr>)<\/tbody>/i)?.[1]
assert.ok(
  template?.includes('000007'),
  'Expected a synthetic row with a sample ID',
)
const specCells = 250000
const specInput = 12 * 1024 * 1024
const near = Math.floor((specCells - countCells(head)) / countCells(template))
function table(rows) {
  return (
    '<table>' +
    head +
    '<tbody>' +
    Array.from({ length: rows }, (_, i) =>
      template.replace('000007', String(i + 1).padStart(6, '0')),
    ).join('') +
    '</tbody></table>'
  )
}
function sized(length) {
  const html = table(4)
  return html + ' '.repeat(length - html.length)
}

export async function checkClipboardCapacity(
  browser,
  url,
  { measure = false } = {},
) {
  assert.equal(maxCells, specCells, 'CAP-1/2: published cell limit')
  assert.equal(maxInput, specInput, 'CAP-1/2: published input size')
  assert.equal(countCells(table(near)), 249989, 'CAP-1: accepted cell fixture')
  assert.equal(
    countCells(table(near + 1)),
    250025,
    'CAP-2: rejected cell fixture',
  )
  for (const [name, html, output, expected] of [
    [
      'near cell cap',
      table(near),
      '#name',
      new RegExp('validated: ' + near + ' rows'),
    ],
    ['over cell cap', table(near + 1), '#error', /too many cells/],
    ['near input cap', sized(specInput - 1), '#name', /validated: 4 rows/],
    ['over input cap', sized(specInput + 1), '#error', /paste is too large/],
  ]) {
    const context = await browser.newContext({
      serviceWorkers: 'block',
    })
    try {
      const page = await context.newPage()
      await page.goto(url)
      const result = await page.evaluate(
        ({ input, output, expected, measure }) =>
          new Promise((resolve, reject) => {
            const box = document.querySelector('#paste')
            const data = new DataTransfer()
            data.setData('text/html', input)
            const started = performance.now()
            let previous = started
            let worst = 0
            const matched = new RegExp(expected)
            box.dispatchEvent(
              new ClipboardEvent('paste', {
                clipboardData: data,
                bubbles: true,
                cancelable: true,
              }),
            )
            function sample(now) {
              worst = Math.max(worst, now - previous)
              previous = now
              const message = document.querySelector(output)?.textContent ?? ''
              if (matched.test(message)) {
                resolve({
                  output: message,
                  elapsed: Math.round(now - started),
                  frameGap: worst,
                })
              } else if (now - started > 15000) {
                reject(
                  Error(
                    'No expected paste result: ' +
                      document.querySelector('#error').textContent,
                  ),
                )
              } else if (measure) requestAnimationFrame(sample)
              else setTimeout(() => sample(performance.now()), 20)
            }
            if (measure) requestAnimationFrame(sample)
            else sample(performance.now())
          }),
        { input: html, output, expected: expected.source, measure },
      )
      assert.match(result.output, expected)
      if (measure)
        console.log(
          JSON.stringify({
            name,
            codeUnits: html.length,
            pasteToObservedResultMs: result.elapsed,
            maxFrameGapMs: Math.round(result.frameGap),
          }),
        )
    } finally {
      await context.close()
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await withStage([], (stage) =>
    withStageServer(stage, async (url) => {
      const browser = await chromium.launch(
        process.env.BENCH_CHROMIUM
          ? { executablePath: process.env.BENCH_CHROMIUM }
          : {},
      )
      try {
        console.log(
          'platform=' +
            process.platform +
            '/' +
            process.arch +
            ' node=' +
            process.version +
            ' chromium=' +
            browser.version(),
        )
        await checkClipboardCapacity(browser, url, { measure: true })
      } finally {
        await browser.close()
      }
    }),
  )
}
