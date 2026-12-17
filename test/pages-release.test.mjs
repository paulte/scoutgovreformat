import test from 'node:test'
import assert from 'node:assert/strict'
import { checkTarget } from '../scripts/check-pages-target.mjs'
import { checkPreviewAssets } from '../scripts/check-pages-preview.mjs'

const settings = {
  account: 'a'.repeat(32),
  project: 'scout-example',
  token: 'synthetic-never-sent',
}
const direct = {
  name: settings.project,
  subdomain: 'scout-example.pages.dev',
  production_branch: 'main',
  source: null,
}
const metadata = (result) =>
  new Response(JSON.stringify({ success: true, result }))

test('DELIVERY-3 targets only the configured Direct Upload project with main as production', async () => {
  let called = 0
  const verified = await checkTarget(settings, async (url, init) => {
    called++
    assert.equal(
      url,
      'https://api.cloudflare.com/client/v4/accounts/' +
        settings.account +
        '/pages/projects/scout-example',
    )
    assert.equal(init.redirect, 'error')
    assert.equal(init.headers.Authorization, 'Bearer ' + settings.token)
    return metadata(direct)
  })
  assert.equal(called, 1)
  assert.equal(verified, direct.subdomain)
  for (const change of [
    { production_branch: 'scout-preview' },
    { source: { type: 'github' } },
    { subdomain: 'scout-example.pages.dev.example.test' },
    { name: 'another-project' },
  ]) {
    await assert.rejects(
      () =>
        checkTarget(settings, async () => metadata({ ...direct, ...change })),
      /Expected the configured/,
    )
  }
  await assert.rejects(
    () =>
      checkTarget({ ...settings, token: '' }, () =>
        assert.fail('must not call API'),
      ),
    /missing or invalid/,
  )
})

test('DELIVERY-2 shared Dev checks exact HTTPS assets and privacy controls', async () => {
  const address = 'https://scoutgovernance-dev.pages.dev/'
  const body = Buffer.from('synthetic static asset')
  const stage = {
    assets: new Map([
      ['/index.html', { body }],
      ['/offline.html', { body }],
      ['/style.css', { body }],
      ['/app.bundle.mjs', { body }],
    ]),
    headers: {
      'content-security-policy': "default-src 'none'",
      'cache-control': 'no-store',
    },
  }
  const visited = []
  await checkPreviewAssets(address, stage, async (url, init) => {
    visited.push(url.pathname)
    assert.equal(init.redirect, 'error')
    return new Response(body, { headers: stage.headers })
  })
  assert.deepEqual(visited, ['/', '/offline', '/style.css', '/app.bundle.mjs'])
  await assert.rejects(
    () =>
      checkPreviewAssets(address, stage, async (url) => {
        if (url.pathname === '/offline') {
          throw new TypeError('unexpected redirect')
        }
        return new Response(body, { headers: stage.headers })
      }),
    /offline\.html: could not fetch hosted route \/offline/,
  )
  await assert.rejects(
    () => checkPreviewAssets(address, stage, async () => new Response(body)),
    /content-security-policy/,
  )
  await assert.rejects(
    () =>
      checkPreviewAssets(
        address,
        stage,
        async () =>
          new Response('changed or injected', { headers: stage.headers }),
      ),
    /hosted bytes differ/,
  )
  for (const bad of [
    'http://scoutgovernance-dev.pages.dev/',
    'https://scout-example.pages.dev/',
    'https://pr13.scoutgovernance-dev.pages.dev/',
    address + '?secret',
  ]) {
    await assert.rejects(
      () => checkPreviewAssets(bad, stage, () => assert.fail('must not fetch')),
      /HTTPS Scout Governance Pages hostname/,
    )
  }
})
