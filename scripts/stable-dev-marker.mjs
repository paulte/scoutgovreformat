import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const stableRoot = 'https://scoutgovernance-dev.pages.dev/'
const markerName = 'scout-governance-release'
const headAnchor = '<meta charset="utf-8">'

export function stableReleaseId(commit, run, attempt) {
  if (
    !/^[0-9a-f]{40}$/.test(commit ?? '') ||
    !/^[1-9][0-9]*$/.test(run ?? '') ||
    !/^[1-9][0-9]*$/.test(attempt ?? '')
  )
    throw Error('Expected the stable Dev commit, source run and attempt.')
  return [commit, run, attempt].join('.')
}

function marker(id) {
  if (!/^[0-9a-f]{40}\.[1-9][0-9]*\.[1-9][0-9]*$/.test(id ?? ''))
    throw Error('Expected a stable Dev release identifier.')
  return '<meta name="' + markerName + '" content="' + id + '">'
}

export function stampStableIndex(html, id) {
  if (html.split(headAnchor).length !== 2 || html.includes(markerName))
    throw Error('Expected one stable Dev HTML marker insertion point.')
  return html.replace(headAnchor, headAnchor + '\n' + marker(id))
}

export function verifyStableIndex(html, id) {
  if (
    html.split(marker(id)).length !== 2 ||
    html.split(markerName).length !== 2
  )
    throw Error('Stable Dev release marker missing, duplicated or stale.')
}

export async function proveStableMarker(
  address,
  stagedIndex,
  id,
  request = fetch,
  nonce = randomUUID(),
) {
  if (address !== stableRoot) throw Error('Expected the exact stable Dev root.')
  const expected = Buffer.from(stagedIndex)
  verifyStableIndex(expected.toString('utf8'), id)
  const ordinary = new URL(address)
  const cacheBusted = new URL(address)
  cacheBusted.searchParams.set('release', id)
  cacheBusted.searchParams.set('probe', nonce)
  for (const url of [ordinary, cacheBusted]) {
    const response = await request(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      ...(url.search ? { cache: 'no-store' } : {}),
    })
    if (
      response.status !== 200 ||
      response.redirected ||
      response.url !== url.href
    )
      throw Error(
        'Stable Dev did not serve the exact requested URL with HTTP 200.',
      )
    const actual = Buffer.from(await response.arrayBuffer())
    verifyStableIndex(actual.toString('utf8'), id)
    if (!actual.equals(expected)) throw Error('Stable Dev index bytes differ.')
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv[2] !== '--staged') throw Error('Expected --staged.')
  const { SOURCE_SHA, SOURCE_RUN_ID, SOURCE_ATTEMPT } = process.env
  const id = stableReleaseId(SOURCE_SHA, SOURCE_RUN_ID, SOURCE_ATTEMPT)
  verifyStableIndex(readFileSync('dist/release/index.html', 'utf8'), id)
}
