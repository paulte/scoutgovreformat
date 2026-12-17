import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const workflow = readFileSync('.github/workflows/dependency-audit.yml', 'utf8')

test('main dependency audit uses no secrets or install', () => {
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/)
  assert.match(workflow, /github\.event\.repository\.private == false/)
  assert.match(workflow, /vars\.ACTIONS_SPEND_BLOCKED != 'true'/)
  assert.match(workflow, /persist-credentials: false/)
  assert.match(workflow, /permissions:\n  contents: read\n/)
  assert.doesNotMatch(workflow, /pull_request|secrets\.|npm (ci|install)/)
})

test('dependency audit fails for either lock', () => {
  assert.match(workflow, /'package-lock\.json'/)
  assert.match(workflow, /'tools\/pages-publish\/package-lock\.json'/)
  assert.match(
    workflow,
    /npm audit --package-lock-only --ignore-scripts --audit-level=moderate/,
  )
  assert.match(workflow, /\(audit_lock\) \|\| status=1/)
  assert.match(
    workflow,
    /\(cd tools\/pages-publish && audit_lock\) \|\| status=1/,
  )
  assert.match(workflow, /exit "\$status"/)
})

test('both dependency audits run even if one registry query fails', () => {
  const marker =
    '      - name: Audit both committed npm locks\n        run: |\n'
  const audit = workflow
    .split(marker)[1]
    .split('\n')
    .map((line) => line.replace(/^ {10}/, ''))
    .join('\n')
  const stub = `location=root
test() { [ "$1" = -f ] && [ "$2" = package-lock.json ]; }
cd() { location="$1"; }
npm() { echo "audited $location"; [ "$location" != "$FAIL_SCOPE" ]; }
`
  for (const [scope, status] of [
    ['none', 0],
    ['root', 1],
    ['tools/pages-publish', 1],
  ]) {
    const result = spawnSync('sh', ['-c', stub + audit], {
      encoding: 'utf8',
      env: { ...process.env, FAIL_SCOPE: scope },
    })
    assert.ifError(result.error)
    assert.equal(result.status, status)
    assert.match(result.stdout, /audited root/)
    assert.match(result.stdout, /audited tools\/pages-publish/)
  }
})
