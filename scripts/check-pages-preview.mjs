import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { readStage } from './shipped-files.mjs'
import { checkTimelineReference } from './timeline-reference.mjs'

export async function checkPreviewAssets(address, stage, request = fetch) {
  if (
    !/^https:\/\/scout-preview\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev\/$/.test(
      address ?? '',
    )
  )
    throw Error('Expected a direct HTTPS Pages preview alias.')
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
  const address = process.env.PREVIEW_URL
  await checkPreviewAssets(address, readStage('dist/release'))
  const browser = await chromium.launch()
  try {
    await checkTimelineReference(browser, address, false)
  } finally {
    await browser.close()
  }
  console.log(
    'Hosted preview headers, exact assets and synthetic clipboard journey passed.',
  )
}
