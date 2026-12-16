import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
const setup = readFileSync('scripts/setup.sh', 'utf8')
const config = JSON.parse(readFileSync('renovate.json', 'utf8'))

function checkRequiredJob(source) {
  assert.match(source, /^  pull_request:\r?$/m)
  const [, job] =
    source.match(/^  verify:\r?\n([\s\S]*?)(?=^  [\w-]+:|(?![\s\S]))/m) ?? []
  assert.ok(job, 'Missing verify job')
  assert.deepEqual(job.match(/^    if:.*$/gm), [
    '    if: github.event.repository.private == false',
  ])
  const steps = job
    .split(/^      - /m)
    .slice(1)
    .map((step) => step.trimEnd())
  const publish = steps.findIndex((step) =>
    step.startsWith('name: Publish static files'),
  )
  assert.ok(
    publish >= 2,
    'Publishing must follow shared verification and locked setup',
  )
  assert.equal(steps[publish - 2], 'run: sh scripts/verify-clean.sh')
  const releaseGate =
    "        if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main' && vars.PAGES_ENABLED == 'true'"
  const install = steps[publish - 1]
  assert.deepEqual(install.split('\n'), [
    'name: Install locked Pages tooling',
    releaseGate,
    '        run: npm ci --prefix tools/pages-publish --ignore-scripts',
  ])
  assert.ok(steps[publish].split('\n').includes(releaseGate))
  assert.match(
    steps[publish],
    /run: \.\/tools\/pages-publish\/node_modules\/\.bin\/wrangler pages deploy site /,
  )
  assert.doesNotMatch(job, /^\s*continue-on-error:/m)
}

test('VERIFY-2 PR verification runs the shared suite before publication', () => {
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
    workflow.replace('vars.PAGES_ENABLED', 'vars.OTHER_FLAG'),
    workflow.replace('npm ci --prefix', 'npm install --prefix'),
    workflow.replace(
      './tools/pages-publish/node_modules/.bin/wrangler',
      'npx wrangler',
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
