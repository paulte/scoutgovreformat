import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) =>
  readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('VERIFY-4: the required Linux suite executes both browser engines without an OS opt-out', () => {
  const release = read('.github/workflows/release.yml')
  const browser = read('scripts/browser.mjs')
  const setup = read('scripts/setup.sh')
  assert.match(
    release,
    /verify:[\s\S]+runs-on: ubuntu-26\.04[\s\S]+run: sh scripts\/verify-clean\.sh/,
  )
  assert.match(release, /stable-dev-candidate:[\s\S]+needs: verify\n/)
  assert.doesNotMatch(release, /macos|continue-on-error/i)
  assert.match(
    JSON.parse(read('package.json')).scripts.test,
    /node scripts\/browser\.mjs$/,
  )
  assert.match(setup, /playwright install --with-deps webkit/)
  assert.match(browser, /await chromium\.launch\(\)/)
  assert.match(browser, /await webkit\.launch\(\)/)
  assert.match(
    browser,
    /SHIP-3[^\n]+\n    await runWebKitJourney\(offlinePath\)/,
  )
})

test('VERIFY-4: macOS is an independent read-only smoke with real failures', () => {
  const smoke = read('.github/workflows/macos-smoke.yml')
  assert.match(smoke, /\n  schedule:\n/)
  assert.match(smoke, /\n  workflow_dispatch:\n/)
  assert.match(smoke, /github\.ref == 'refs\/heads\/main'/)
  assert.match(smoke, /vars\.ACTIONS_SPEND_BLOCKED == 'true'/)
  assert.match(smoke, /permissions:\n  contents: read/)
  assert.match(smoke, /persist-credentials: false/)
  assert.match(smoke, /node-version-file: \.nvmrc/)
  assert.match(smoke, /node scripts\/browser\.mjs --webkit-journey/)
  assert.doesNotMatch(
    smoke,
    /pull_request|workflow_run|continue-on-error|secrets\.|: write|wrangler/,
  )
  for (const workflow of ['release', 'pages-stable-dev', 'automerge']) {
    assert.doesNotMatch(
      read('.github/workflows/' + workflow + '.yml'),
      /macos-smoke|verify-macos/,
    )
  }
})
