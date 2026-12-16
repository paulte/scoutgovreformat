import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { readStage } from './shipped-files.mjs'
import { checkTimelineReference } from './timeline-reference.mjs'

export async function checkPreviewAssets(address, stage, request = fetch) {
  if (
    !/^https:\/\/pr[1-9][0-9]*\.scoutgovernance-dev\.pages\.dev\/$/.test(
      address ?? '',
    )
  )
    throw Error('Expected a fixed HTTPS Scout Governance Pages hostname.')
  for (const [path, { body }] of stage.assets) {
    const response = await request(
      new URL(path === '/index.html' ? '/' : path, address),
      {
        redirect: 'error',
      },
    )
    assert.equal(response.status, 200, path + ': expected the hosted asset')
    for (const [name, expected] of Object.entries(stage.headers)) {
      assert.equal(response.headers.get(name), expected, path + ': ' + name)
    }
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      body,
      path + ': hosted bytes differ',
    )
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const address = process.env.PAGES_URL
  await checkPreviewAssets(address, readStage('dist/release'))
  const browser = await chromium.launch()
  try {
    await checkTimelineReference(browser, address, false)
  } finally {
    await browser.close()
  }
  console.log(
    'Hosted Pages headers, exact assets and synthetic clipboard journey passed.',
  )
}
