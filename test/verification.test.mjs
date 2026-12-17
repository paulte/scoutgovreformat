import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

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

test('VERIFY-2 PR verification runs the shared suite without publishing', () => {
  checkRequiredJob(workflow)
  const { scripts } = JSON.parse(readFileSync('package.json'))
  assert.match(
    scripts.test,
    /actionlint .*&& .*build\.mjs && .*npm run test:coverage && node scripts\/browser\.mjs$/,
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
      "if: steps.scope.outputs.docs_only != 'true'",
      'if: false',
    ),
  ])
    assert.throws(() => checkRequiredJob(altered))
})

test('DELIVERY-1/3 only a verified main push can deploy to the sole Dev environment', () => {
  const sources = readdirSync('.github/workflows')
    .filter((file) => file.endsWith('.yml'))
    .map((file) => readFileSync('.github/workflows/' + file, 'utf8'))
  const publisher = readFileSync(
    '.github/workflows/pages-stable-dev.yml',
    'utf8',
  )
  const combined = sources.join('\n')
  assert.doesNotMatch(
    combined,
    /environment: pages-dev\b|PAGES_DEV_ENABLED|PAGES_STABLE_DEV_AUTO|CLOUDFLARE_DEV_|pages-pr-|publish-pr:/,
  )
  assert.match(publisher, /workflows: \[Verify and publish\]/)
  assert.match(
    job(workflow, 'stable-dev-candidate'),
    /github\.event_name == 'push'/,
  )
  for (const name of ['inspect', 'publish-main']) {
    const block = job(publisher, name)
    assert.match(block, /workflow_run\.event == 'push'/)
    assert.match(block, /github\.ref == 'refs\/heads\/main'/)
    assert.match(block, /workflow_run\.head_branch == 'main'/)
    assert.match(block, /workflow_run\.conclusion == 'success'/)
    assert.match(
      block,
      /workflow_run\.head_repository\.full_name == github\.repository/,
    )
  }
  // The workflow must carry the immutable trigger identity into the selector.
  // The selector's behavior across main changes is exercised by
  // stable-dev-release.test.mjs and docs-only-continuation.test.mjs.
  const inspect = job(publisher, 'inspect')
  const publish = job(publisher, 'publish-main')
  const proof = job(publisher, 'prove-stable-dev')
  assert.match(
    inspect,
    /SOURCE_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/,
  )
  assert.match(
    inspect,
    /SOURCE_ATTEMPT: \$\{\{ github\.event\.workflow_run\.run_attempt \}\}/,
  )
  assert.match(inspect, /check-stable-dev-release\.mjs --inspect/)
  assert.match(publish, /needs\.inspect\.outputs\.artifact != ''/)
  assert.match(publish, /check-stable-dev-release\.mjs --recheck/)
  assert.match(proof, /check-stable-dev-release\.mjs --current/)
  for (const name of ['inspect', 'publish-main', 'prove-stable-dev']) {
    const block = job(publisher, name)
    assert.match(block, /ref: \$\{\{ github\.sha \}\}/)
    assert.match(block, /artifact-ids: .*outputs\.artifact \}\}/)
    assert.match(block, /digest-mismatch: error/)
  }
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
