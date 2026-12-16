import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderSetup, verifiedPins } from '../scripts/refresh-actionlint.mjs'

const version = '9.8.7'
const platforms = ['darwin_amd64', 'darwin_arm64', 'linux_amd64', 'linux_arm64']
const source = readFileSync(
  new URL('../scripts/setup.sh', import.meta.url),
  'utf8',
)
const digest = (value) => createHash('sha256').update(value).digest('hex')

function fixture(change = (assets) => assets, releaseChange = {}) {
  const archives = new Map(
    platforms.map((platform) => [
      'actionlint_' + version + '_' + platform + '.tar.gz',
      Buffer.from(platform),
    ]),
  )
  const assets = change(
    [...archives].map(([name, value]) => ({
      name,
      digest: 'sha256:' + digest(value),
    })),
  )
  return async (url) => {
    if (
      url ===
      'https://api.github.com/repos/rhysd/actionlint/releases/tags/v9.8.7'
    ) {
      return JSON.stringify({
        tag_name: 'v' + version,
        draft: false,
        prerelease: false,
        assets,
        ...releaseChange,
      })
    }
    for (const [name, bytes] of archives) {
      if (
        url ===
        'https://github.com/rhysd/actionlint/releases/download/v9.8.7/' + name
      )
        return bytes
    }
    assert.fail('Unexpected release request: ' + url)
  }
}

test('ACTIONLINT-1 replaces the version and all four independently checked pins', async () => {
  const pins = await verifiedPins(version, fixture())
  const output = renderSetup(source, version, pins)
  assert.match(output, /^version=9\.8\.7$/m)
  for (const platform of platforms) {
    assert.ok(
      output.includes('target=' + platform + '\n  digest=' + digest(platform)),
    )
  }
  assert.equal(renderSetup(output, version, pins), output)
})

test('ACTIONLINT-2 rejects incomplete, duplicate, stale, and corrupt release data', async () => {
  await assert.rejects(
    verifiedPins(
      version,
      fixture((a) => a.slice(1)),
    ),
    /Missing/,
  )
  await assert.rejects(
    verifiedPins(
      version,
      fixture((a) => [...a, a[3]]),
    ),
    /duplicate/,
  )
  await assert.rejects(
    verifiedPins(
      version,
      fixture((a) =>
        a.map((x) => ({ ...x, digest: 'sha256:' + '0'.repeat(64) })),
      ),
    ),
    /mismatch/,
  )
  await assert.rejects(
    verifiedPins(version, fixture(undefined, { tag_name: 'v9.8.6' })),
    /matching/,
  )
  await assert.rejects(verifiedPins('../broken', fixture()), /numeric/)
  await assert.rejects(verifiedPins('09.8.7', fixture()), /numeric/)
  const pins = await verifiedPins(version, fixture())
  assert.throws(
    () => renderSetup(source + '\nversion=1.2.3', version, pins),
    /layout/,
  )
})
