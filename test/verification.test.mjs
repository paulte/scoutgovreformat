import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('VERIFY-2 PR verification runs the shared suite before publication', () => {
  const workflow = readFileSync('.github/workflows/release.yml','utf8')
  assert.match(workflow,/^  pull_request:$/m)
  assert.match(workflow,/  verify:[\s\S]*run: npm ci --ignore-scripts[\s\S]*run: npm run setup[\s\S]*run: npm test\n      - name: Publish static files/)
  const {scripts} = JSON.parse(readFileSync('package.json'))
  assert.match(scripts.test,/actionlint .*&& .*offline\.mjs && .*node --test && node scripts\/browser\.mjs$/)
})
