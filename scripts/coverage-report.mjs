import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { relative, sep } from 'node:path'

export const coreFiles = Object.freeze([
  'site/expiry-dates.mjs',
  'site/governance-timeline.mjs',
  'site/input-limits.mjs',
  'site/scout-model.mjs',
  'site/scout-table.mjs',
])
const dimensions = Object.freeze({
  Line: ['Lines', 95],
  Branch: ['Branches', 90],
  Function: ['Functions', 95],
})

export function coreMeasurement(summary) {
  if (
    typeof summary?.workingDirectory !== 'string' ||
    !Array.isArray(summary.files) ||
    !summary.files.every((file) => typeof file?.path === 'string') ||
    JSON.stringify(
      summary.files
        .map(({ path }) =>
          relative(summary.workingDirectory, path).split(sep).join('/'),
        )
        .sort(),
    ) !== JSON.stringify(coreFiles)
  )
    throw Error('Expected coverage for exactly the five core modules.')
  return Object.entries(dimensions).map(([key, [label, floor]]) => {
    const total = summary.totals?.['total' + key + 'Count']
    const covered = summary.totals?.['covered' + key + 'Count']
    if (
      !Number.isSafeInteger(total) ||
      !Number.isSafeInteger(covered) ||
      total <= 0 ||
      covered < 0 ||
      covered > total
    )
      throw Error('Invalid core coverage counts.')
    if (covered / total < floor / 100)
      throw Error(
        'Core coverage is below its required floor for ' + label + '.',
      )
    return {
      label,
      floor,
      total,
      covered,
      percent: ((covered / total) * 100).toFixed(2),
    }
  })
}

export async function readMeasurement(source) {
  let measurement
  for await (const event of source) {
    if (event.type !== 'test:coverage') continue
    if (measurement) throw Error('More than one core coverage summary.')
    measurement = coreMeasurement(event.data?.summary)
  }
  if (!measurement) throw Error('Core coverage summary was not produced.')
  return measurement
}

export function formatSummary(rows, commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid tested commit.')
  return (
    [
      '### Core unit coverage',
      '',
      'Tested commit: `' +
        commit +
        '`. Coverage for five core modules only; not browser, whole-app or deployment coverage.',
      '',
      '| Metric | Measured | Covered / total | Required floor |',
      '| --- | ---: | ---: | ---: |',
      ...rows.map(
        ({ label, percent, covered, total, floor }) =>
          '| ' +
          label +
          ' | ' +
          percent +
          '% | ' +
          covered +
          ' / ' +
          total +
          ' | ' +
          floor +
          '% |',
      ),
      '',
    ].join('\n') + '\n'
  )
}

export default async function* (source) {
  const rows = await readMeasurement(source)
  if (
    process.env.GITHUB_ACTIONS === 'true' &&
    process.env.GITHUB_STEP_SUMMARY
  ) {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim()
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, formatSummary(rows, commit))
  }
  yield 'Core unit coverage summary verified for five modules.\n'
}
