import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { renderCoverageBadge } from '../scripts/coverage-badge.mjs'
import {
  coreFiles,
  coreMeasurement,
  formatSummary,
  readMeasurement,
} from '../scripts/coverage-report.mjs'

const read = (file) =>
  readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const complete = {
  workingDirectory: process.cwd(),
  files: coreFiles.map((file) => ({ path: join(process.cwd(), file) })),
  totals: {
    coveredLineCount: 9737,
    totalLineCount: 10000,
    coveredBranchCount: 467,
    totalBranchCount: 500,
    coveredFunctionCount: 195,
    totalFunctionCount: 200,
  },
}

test('COV-4 measures exact scope and distinguishes measured percentages from floors', () => {
  const rows = coreMeasurement(complete)
  assert.deepEqual(
    rows.map(({ percent, floor }) => [percent, floor]),
    [
      ['97.37', 95],
      ['93.40', 90],
      ['97.50', 95],
    ],
  )
  const commit = 'a'.repeat(40)
  const summary = formatSummary(rows, commit)
  assert.match(summary, new RegExp(commit))
  assert.match(summary, /97\.37% \| 9737 \/ 10000 \| 95%/)
  assert.match(summary, /not browser, whole-app or deployment coverage/)
  assert.throws(() => formatSummary(rows, '<script>'), /Invalid tested commit/)
})

test('COV-4 rejects missing, duplicate, malformed and incomplete coverage evidence', async () => {
  const event = { type: 'test:coverage', data: { summary: complete } }
  assert.deepEqual(
    await readMeasurement([{ type: 'test:pass' }, event]),
    coreMeasurement(complete),
  )
  await assert.rejects(readMeasurement([]), /not produced/)
  await assert.rejects(readMeasurement([event, event]), /More than one/)
  await assert.rejects(
    readMeasurement([{ type: 'test:coverage' }]),
    /exactly the five/,
  )
  assert.throws(
    () => coreMeasurement({ ...complete, files: complete.files.slice(1) }),
    /exactly the five/,
  )
  assert.throws(
    () =>
      coreMeasurement({
        ...complete,
        totals: { ...complete.totals, totalLineCount: 0 },
      }),
    /Invalid core coverage counts/,
  )
  assert.throws(
    () =>
      coreMeasurement({
        ...complete,
        totals: { ...complete.totals, coveredBranchCount: 449 },
      }),
    /below its required floor/,
  )
})

test('COV-3 README coverage snapshot is attributable and matches its generated SVG', () => {
  const baseline = JSON.parse(read('docs/badges/core-coverage.json'))
  const sha = baseline.commit.slice(0, 7)
  const value = baseline.lines.toFixed(2) + '%'
  const readme = read('README.md')
  const docs = read('docs/coverage-report.md')
  const badge = read('docs/badges/core-coverage.svg')
  assert.equal(badge, renderCoverageBadge(baseline))
  assert.ok(badge.includes('Core lines @ ' + sha + ': ' + value))
  assert.ok(readme.includes(`Core line coverage snapshot: ${value} at ${sha}`))
  assert.ok(docs.includes(`/actions/runs/${baseline.run}/job/${baseline.job}`))
  assert.match(readme, /release\.yml\/badge\.svg\?branch=main&event=push/)
  assert.doesNotMatch(badge, /<script|\shref=/i)
  assert.throws(
    () => renderCoverageBadge({ ...baseline, commit: 'a"><script>' }),
    /Invalid core coverage snapshot/,
  )
})
