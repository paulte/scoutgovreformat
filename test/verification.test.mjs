import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const workflow = readFileSync('.github/workflows/release.yml','utf8')
const setup = readFileSync('scripts/setup.sh','utf8')
const config = JSON.parse(readFileSync('renovate.json','utf8'))

function checkRequiredJob(source) {
  assert.match(source,/^  pull_request:\r?$/m)
  const [, job] = source.match(/^  verify:\r?\n([\s\S]*?)(?=^  [\w-]+:|(?![\s\S]))/m) ?? []
  assert.ok(job,'Missing verify job')
  assert.deepEqual(job.match(/^    if:.*$/gm),['    if: github.event.repository.private == false'])
  const steps = job.split(/^      - /m).slice(1).map(step=>step.trimEnd())
  const publish = steps.findIndex(step=>step.startsWith('name: Publish static files'))
  assert.ok(publish >= 3,'Publishing must follow the shared suite')
  assert.deepEqual(steps.slice(publish-3,publish),[
    'run: npm ci --ignore-scripts',
    'run: npm run setup',
    'run: npm test',
  ])
  assert.doesNotMatch(job,/^\s*continue-on-error:/m)
}

test('VERIFY-2 PR verification runs the shared suite before publication', () => {
  checkRequiredJob(workflow)
  const {scripts} = JSON.parse(readFileSync('package.json'))
  assert.match(scripts.test,/actionlint .*&& .*offline\.mjs && .*node --test && node scripts\/browser\.mjs$/)
})

test('VERIFY-2 rejects disabled or conditional shared PR checks', () => {
  for (const altered of [
    workflow.replace('if: github.event.repository.private == false','if: false'),
    workflow.replace('      - run: npm test','      - run: npm test\n        if: false'),
    workflow.replace('      - run: npm run setup','      - run: npm run setup\n        continue-on-error: true'),
  ]) assert.throws(()=>checkRequiredJob(altered))
})

test('VERIFY-1 Renovate can find the actionlint pin and setup verifies the archive', () => {
  const manager = config.customManagers.find(rule=>rule.depNameTemplate === 'rhysd/actionlint')
  assert.equal(manager.datasourceTemplate,'github-releases')
  const [filePattern] = manager.managerFilePatterns
  assert.match('scripts/setup.sh',new RegExp(filePattern.slice(1,-1)))
  assert.match(setup.match(new RegExp(manager.matchStrings[0])).groups.currentValue,/^\d+\.\d+\.\d+$/)
  assert.equal([...setup.matchAll(/digest=[a-f0-9]{64} ;;/g)].length,4)
  assert.ok(setup.indexOf('shasum -a 256 -c -') >= 0)
  assert.ok(setup.indexOf('shasum -a 256 -c -') < setup.indexOf('tar -xzf'))
})
