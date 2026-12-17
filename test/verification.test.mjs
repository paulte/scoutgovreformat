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
  assert.match(
    verify,
    /if: steps\.scope\.outputs\.docs_only != 'true'\n        run: sh scripts\/verify-clean\.sh/,
  )
  assert.match(
    verify,
    /if: steps\.scope\.outputs\.docs_only == 'true'\n        run: node scripts\/check-docs\.mjs/,
  )
  assert.match(
    verify,
    /Require verification to be enabled[\s\S]*?ACTIONS_SPEND_BLOCKED != 'true'[\s\S]*?exit 1/,
  )
  assert.doesNotMatch(
    source,
    /secrets\.|\benvironment:|continue-on-error:|wrangler/,
  )
}

function checkPreview(source, publisher) {
  const candidate = job(source, 'candidate')
  assert.match(candidate, /github\.event_name == 'pull_request'/)
  assert.match(
    candidate,
    /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/,
  )
  assert.match(candidate, /vars\.PAGES_DEV_ENABLED == 'true'/)
  assert.match(candidate, /needs: verify/)
  assert.match(
    candidate,
    /ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/,
  )
  assert.match(
    candidate,
    /node scripts\/browser\.mjs --stage dist\/release[\s\S]+?actions\/upload-artifact@/,
  )
  assert.match(
    candidate,
    /path: \|\n            dist\/release\n            dist\/release-manifest\.json\n          if-no-files-found: error/,
  )
  assert.match(
    publisher,
    /^on:\n  workflow_run:\n    workflows: \[Verify and publish\]\n    types: \[completed\]/m,
  )
  assert.doesNotMatch(
    publisher,
    /pull_request_target|continue-on-error:|head\.sha.*checkout/,
  )
  const inspect = job(publisher, 'inspect')
  const deploy = job(publisher, 'publish-pr')
  const hosted = job(publisher, 'prove-preview')
  for (const protectedJob of [inspect, deploy]) {
    assert.match(protectedJob, /vars\.PAGES_DEV_ENABLED == 'true'/)
    assert.match(protectedJob, /github\.ref == 'refs\/heads\/main'/)
    assert.match(
      protectedJob,
      /github\.event\.workflow_run\.head_repository\.full_name == github\.repository/,
    )
  }
  for (const part of [inspect, deploy, hosted]) {
    assert.match(part, /ref: \$\{\{ github\.sha \}\}/)
    assert.match(part, /node-version-file: \.nvmrc/)
    assert.match(part, /artifact-ids: .*outputs\.artifact \}\}/)
    assert.match(part, /run-id: \$\{\{ github\.event\.workflow_run\.id \}\}/)
    assert.match(part, /digest-mismatch: error/)
    assert.doesNotMatch(part, /head\.sha|:\s+write/)
  }
  for (const credentialFree of [inspect, hosted])
    assert.doesNotMatch(credentialFree, /secrets\.|environment:|wrangler/)
  assert.match(
    inspect,
    /node scripts\/check-dev-release\.mjs[\s\S]+?node scripts\/browser\.mjs --stage dist\/release[\s\S]+?GITHUB_OUTPUT/,
  )
  assert.match(deploy, /needs: inspect/)
  assert.match(deploy, /environment: pages-dev/)
  assert.match(deploy, /npm ci --prefix tools\/pages-publish --ignore-scripts/)
  assert.match(
    deploy,
    /scripts\/check-dev-release\.mjs --recheck[\s\S]+?--verify "\$SOURCE_SHA" "\$MANIFEST_SHA"[\s\S]+?secrets\.CLOUDFLARE_DEV_API_TOKEN/,
  )
  assert.match(deploy, /PROJECT: scoutgovernance-dev/)
  assert.match(deploy, /test "\$hostname" = scoutgovernance-dev\.pages\.dev/)
  assert.match(
    deploy,
    /\.\/tools\/pages-publish\/node_modules\/\.bin\/wrangler pages deploy dist\/release --project-name "\$PROJECT" --branch "pr\$PR"/,
  )
  assert.equal((publisher.match(/secrets\./g) ?? []).length, 2)
  assert.match(hosted, /needs: \[inspect, publish-pr\]/)
  assert.match(hosted, /node scripts\/check-pages-preview\.mjs/)
}

test('VERIFY-2 PR verification runs the shared suite without publishing', () => {
  checkRequiredJob(workflow)
  const { scripts } = JSON.parse(readFileSync('package.json'))
  assert.match(
    scripts.test,
    /actionlint .*&& .*offline\.mjs && .*npm run test:coverage && node scripts\/browser\.mjs$/,
  )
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
  ])
    assert.throws(() => checkRequiredJob(altered))
})

test('DELIVERY-1/3 dev preview cannot use fork credentials or deploy unverified or production bytes', () => {
  const preview = readFileSync('.github/workflows/pages-dev.yml', 'utf8')
  checkPreview(workflow, preview)
  for (const altered of [
    preview.replace('environment: pages-dev', 'environment: production'),
    preview.replaceAll('artifact-ids:', 'name:'),
    preview.replaceAll('digest-mismatch: error', 'digest-mismatch: warn'),
    preview.replaceAll('refs/heads/main', 'refs/heads/feature'),
    preview.replace('vars.PAGES_DEV_ENABLED', 'vars.OTHER_FLAG'),
    preview.replace('pages deploy dist/release', 'pages deploy site'),
    preview.replace('--branch "pr$PR"', '--branch main'),
    preview.replace('node scripts/check-dev-release.mjs --recheck', 'true'),
    preview.replaceAll(
      'ref: ${{ github.sha }}',
      'ref: ${{ github.event.workflow_run.head_sha }}',
    ),
  ])
    assert.throws(() => checkPreview(workflow, altered))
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
  assert.equal([...setup.matchAll(/^  digest=[a-f0-9]{64}\n  ;;$/gm)].length, 4)
  assert.ok(setup.indexOf('shasum -a 256 -c -') >= 0)
  assert.ok(setup.indexOf('shasum -a 256 -c -') < setup.indexOf('tar -xzf'))
})

test('PREVIEW-5 a no-op cannot download an artifact or queue Pages approval', () => {
  const preview = readFileSync(
    new URL('../.github/workflows/pages-dev.yml', import.meta.url),
    'utf8',
  )
  const [inspect, publish] = preview.split(/^  publish-pr:/m)
  assert.match(inspect, /node scripts\/check-dev-release\.mjs --inspect/)
  assert.match(
    inspect,
    /uses: actions\/download-artifact[^\n]*\n\s+if: steps\.identity\.outputs\.artifact != ''/,
  )
  assert.match(
    inspect,
    /name: Prove the exact downloaded files[^\n]*\n\s+if: steps\.identity\.outputs\.artifact != ''/,
  )
  assert.match(publish, /if: >-\n\s+needs\.inspect\.outputs\.artifact != '' &&/)
  assert.match(publish, /needs: inspect[\s\S]+environment: pages-dev/)
  assert.match(publish, /node scripts\/check-dev-release\.mjs --recheck/)
})
