import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const areas = [
  [
    'verification',
    /^(?:\.github\/|test\/|scripts\/|package(?:-lock)?\.json$|renovate\.json$|\.nvmrc$|\.npmrc$|offline\.mjs$)/,
  ],
  [
    'input boundary',
    /^site\/(?:_headers$|index\.html$|app\.mjs$|scout-model\.mjs$|table-view\.mjs$|input-limits\.mjs$|scout-worker\.mjs$|scout-table\.mjs$)/,
  ],
  [
    'policy',
    /^(?:AGENTS\.md$|SECURITY\.md$|specs\/|docs\/(?:main-protection|dependency-automerge|check-change-review|public-repository-safeguards|debt)\.md$)/,
  ],
  [
    'format scope',
    /^(?:Makefile$|\.format-baseline\.json$|\.prettier[^/]*$|\.githooks\/)/,
  ],
]

export function classifyPaths(paths) {
  return [...new Set(paths)]
    .sort()
    .flatMap((path) =>
      areas
        .filter(([, match]) => match.test(path))
        .map(([area]) => ({ area, path })),
    )
}

export function report(base, head = 'HEAD', cwd = process.cwd()) {
  const git = (args) =>
    execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  const commit = (ref) =>
    git(['rev-parse', '--verify', '--end-of-options', ref + '^{commit}']).trim()
  const old = commit(base)
  const next = commit(head)
  const files = git([
    'diff',
    '--no-renames',
    '--name-only',
    '-z',
    old + '...' + next,
    '--',
  ])
    .split('\0')
    .filter(Boolean)
  return classifyPaths(files)
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [base, head, ...extra] = process.argv.slice(2)
  if (!base || extra.length) {
    console.error('Usage: node scripts/check-change-report.mjs BASE [HEAD]')
    process.exitCode = 2
  } else {
    try {
      const matches = report(base, head)
      for (const { area, path } of matches)
        console.log(area + ': ' + JSON.stringify(path))
      console.log(
        matches.length
          ? 'Review these changes and record evidence in the PR.'
          : 'No listed assurance paths changed; unlisted paths still need review.',
      )
    } catch {
      console.error(
        'Cannot compare the supplied Git revisions. Use locally available commits with a common base.',
      )
      process.exitCode = 2
    }
  }
}
