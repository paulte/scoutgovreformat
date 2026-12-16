import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { readStage } from './shipped-files.mjs'
import { checkTimelineReference } from './timeline-reference.mjs'
import { proveStableMarker, stableReleaseId } from './stable-dev-marker.mjs'

// Cloudflare Pages serves these HTML files at extensionless routes.
const htmlRoutes = new Map([
  ['/index.html', '/'],
  ['/offline.html', '/offline'],
])

export async function checkPreviewAssets(
  address,
  stage,
  request = fetch,
  mode = 'pr',
) {
  const valid =
    mode === 'stable-dev'
      ? address === 'https://scoutgovernance-dev.pages.dev/'
      : mode === 'pr' &&
        /^https:\/\/pr[1-9][0-9]*\.scoutgovernance-dev\.pages\.dev\/$/.test(
          address ?? '',
        )
  if (!valid)
    throw Error('Expected a fixed HTTPS Scout Governance Pages hostname.')
  for (const [path, { body }] of stage.assets) {
    const url = new URL(htmlRoutes.get(path) ?? path, address)
    let response
    try {
      response = await request(url, { redirect: 'error' })
    } catch (cause) {
      throw Error(path + ': could not fetch hosted route ' + url.pathname, {
        cause,
      })
    }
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
  const [mode] = process.argv.slice(2)
  if (mode !== undefined && mode !== '--stable-dev')
    throw Error('Unknown hosted Pages proof mode.')
  const stage = readStage('dist/release')
  if (mode === '--stable-dev') {
    const { SOURCE_SHA, SOURCE_RUN_ID, SOURCE_ATTEMPT } = process.env
    const id = stableReleaseId(SOURCE_SHA, SOURCE_RUN_ID, SOURCE_ATTEMPT)
    await proveStableMarker(address, stage.assets.get('/index.html').body, id)
    console.log('Verified stable Dev release marker: ' + id)
  }
  await checkPreviewAssets(
    address,
    stage,
    fetch,
    mode === '--stable-dev' ? 'stable-dev' : 'pr',
  )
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
