import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
const setup = readFileSync('scripts/setup.sh', 'utf8')
const config = JSON.parse(readFileSync('renovate.json', 'utf8'))

function job(source, id) {
  const match = source.match(
    new RegExp(
      '^  ' + id + ':\\r?\\n([\\s\\S]*?)(?=^  [\\w-]+:|(?![\\s\\S]))',
      'm',
    ),
  )
  assert.ok(match, 'Missing ' + id + ' job')
  return match[1]
}

function checkRequiredJob(source) {
  assert.match(source, /^  pull_request:\r?$/m)
  const verify = job(source, 'verify')
  assert.deepEqual(verify.match(/^    if:.*$/gm), [
    '    if: github.event.repository.private == false',
  ])
  assert.equal(
    verify.trimEnd().split('\n').at(-1),
    '      - run: sh scripts/verify-clean.sh',
  )
  assert.match(
    verify,
    /Require verification to be enabled[\s\S]*?ACTIONS_SPEND_BLOCKED != 'true'[\s\S]*?exit 1/,
  )
  assert.doesNotMatch(
    verify,
    /secrets\.|environment:|continue-on-error:|wrangler|upload-artifact/,
  )
}

function checkPromotion(source) {
  const candidate = job(source, 'candidate')
  const transfer = job(source, 'prove-transfer')
  const publish = job(source, 'publish-pages')
  const preview = job(source, 'prove-preview')
  for (const credentialFree of [candidate, transfer, preview])
    assert.doesNotMatch(
      credentialFree,
      /secrets\.|environment:|wrangler|continue-on-error:/,
    )
  assert.match(candidate, /needs: verify/)
  assert.match(candidate, /github\.ref == 'refs\/heads\/main'/)
  assert.match(candidate, /github\.event_name == 'workflow_dispatch'/)
  assert.match(
    candidate,
    /github\.event_name == 'push' && vars\.PAGES_ENABLED == 'true'/,
  )
  assert.match(
    candidate,
    /manifest: \$\{\{ steps\.prove\.outputs\.manifest \}\}/,
  )
  assert.match(
    candidate,
    /artifact: \$\{\{ steps\.upload\.outputs\.artifact-id \}\}/,
  )
  assert.match(
    candidate,
    /node scripts\/release-artifact\.mjs\n[\s\S]*?sha256sum dist\/release-manifest\.json[\s\S]*?node scripts\/release-artifact\.mjs --verify[\s\S]*?node scripts\/browser\.mjs --stage dist\/release[\s\S]*?node scripts\/release-artifact\.mjs --verify[\s\S]*?GITHUB_OUTPUT[\s\S]*?actions\/upload-artifact@/,
  )
  assert.match(
    candidate,
    /path: \|\n            dist\/release\n            dist\/release-manifest\.json\n          if-no-files-found: error/,
  )
  assert.match(transfer, /needs: candidate/)
  assert.match(transfer, /Require one verified artifact ID/)
  assert.match(publish, /needs: \[candidate, prove-transfer\]/)
  assert.match(publish, /github\.ref == 'refs\/heads\/main'/)
  assert.match(
    publish,
    /github\.event_name == 'push' && vars\.PAGES_ENABLED == 'true'/,
  )
  assert.match(
    publish,
    /inputs\.target == 'production' && vars\.PAGES_ENABLED == 'true'/,
  )
  assert.match(
    publish,
    /inputs\.target == 'preview' && vars\.PAGES_PREVIEW_ENABLED == 'true'/,
  )
  assert.match(
    publish,
    /environment: \$\{\{ inputs\.target == 'preview' && 'pages-preview' \|\| 'pages-production' \}\}/,
  )
  for (const consumer of [transfer, publish, preview]) {
    assert.match(consumer, /actions\/download-artifact@[0-9a-f]{40}/)
    assert.match(
      consumer,
      /artifact-ids: \$\{\{ needs\.candidate\.outputs\.artifact \}\}\n          path: dist\n          digest-mismatch: error/,
    )
    assert.match(
      consumer,
      /MANIFEST_SHA: \$\{\{ needs\.candidate\.outputs\.manifest \}\}/,
    )
    assert.match(
      consumer,
      /node scripts\/release-artifact\.mjs --verify "\$GITHUB_SHA" "\$MANIFEST_SHA"/,
    )
    assert.doesNotMatch(
      consumer,
      /run: .*offline\.mjs|run: .*release-artifact\.mjs\s*$|continue-on-error:/m,
    )
  }
  assert.match(publish, /npm ci --prefix tools\/pages-publish --ignore-scripts/)
  assert.match(publish, /git ls-remote --exit-code origin refs\/heads\/main/)
  assert.match(
    publish,
    /--verify "\$GITHUB_SHA" "\$MANIFEST_SHA"[\s\S]*?secrets\.CLOUDFLARE_API_TOKEN/,
  )
  assert.match(
    publish,
    /scripts\/check-pages-target\.mjs[\s\S]*?\.\/tools\/pages-publish\/node_modules\/\.bin\/wrangler pages deploy dist\/release /,
  )
  assert.equal((source.match(/secrets\./g) ?? []).length, 2)
  assert.match(preview, /needs: \[candidate, publish-pages\]/)
  assert.match(preview, /node scripts\/check-pages-preview\.mjs/)
}

test('VERIFY-2 PR verification runs the shared suite without publishing', () => {
  checkRequiredJob(workflow)
  const { scripts } = JSON.parse(readFileSync('package.json'))
  assert.match(
    scripts.test,
    /actionlint .*&& .*offline\.mjs && .*npm run test:coverage && node scripts\/browser\.mjs$/,
  )
})

test('VERIFY-2 rejects disabled or conditional shared PR checks', () => {
  for (const altered of [
    workflow.replace(
      'if: github.event.repository.private == false',
      'if: false',
    ),
    workflow.replace(
      "ACTIONS_SPEND_BLOCKED != 'true'",
      "ACTIONS_SPEND_BLOCKED == 'true'",
    ),
    workflow.replace(
      '      - run: sh scripts/verify-clean.sh',
      '      - run: sh scripts/verify-clean.sh\n        if: false',
    ),
    workflow.replace(
      '      - run: sh scripts/verify-clean.sh',
      '      - run: sh scripts/verify-clean.sh\n        continue-on-error: true',
    ),
  ])
    assert.throws(() => checkRequiredJob(altered))
})

test('DELIVERY-1/3 requires exact same-run artifacts, credential-free verification and protected publishing', () => {
  checkPromotion(workflow)
  for (const altered of [
    workflow.replace('needs: [candidate, prove-transfer]', 'needs: candidate'),
    workflow.replaceAll('artifact-ids:', 'name:'),
    workflow.replaceAll('digest-mismatch: error', 'digest-mismatch: warn'),
    workflow.replaceAll('refs/heads/main', 'refs/heads/feature'),
    workflow.replace('vars.PAGES_PREVIEW_ENABLED', 'vars.OTHER_FLAG'),
    workflow.replace('pages deploy dist/release', 'pages deploy site'),
    workflow.replace('npm ci --prefix', 'npm install --prefix'),
    workflow.replace(
      './tools/pages-publish/node_modules/.bin/wrangler',
      'npx wrangler',
    ),
    workflow.replace(
      '      - name: Require one verified artifact ID',
      '    environment: production\n      - name: Require one verified artifact ID',
    ),
  ])
    assert.throws(() => checkPromotion(altered))
})

test('VERIFY-1 Renovate can find the actionlint pin and setup verifies the archive', () => {
  const manager = config.customManagers.find(
    (rule) => rule.depNameTemplate === 'rhysd/actionlint',
  )
  assert.equal(manager.datasourceTemplate, 'github-releases')
  const [filePattern] = manager.managerFilePatterns
  assert.match('scripts/setup.sh', new RegExp(filePattern.slice(1, -1)))
  assert.match(
    setup.match(new RegExp(manager.matchStrings[0])).groups.currentValue,
    /^\d+\.\d+\.\d+$/,
  )
  assert.equal([...setup.matchAll(/digest=[a-f0-9]{64} ;;/g)].length, 4)
  assert.ok(setup.indexOf('shasum -a 256 -c -') >= 0)
  assert.ok(setup.indexOf('shasum -a 256 -c -') < setup.indexOf('tar -xzf'))
})
