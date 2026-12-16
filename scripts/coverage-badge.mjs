import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const snapshotFile = new URL(
  '../docs/badges/core-coverage.json',
  import.meta.url,
)
const imageFile = new URL('../docs/badges/core-coverage.svg', import.meta.url)

export function renderCoverageBadge({
  commit,
  run,
  job,
  lines,
  branches,
  functions,
}) {
  if (
    typeof commit !== 'string' ||
    !/^[a-f0-9]{40}$/.test(commit) ||
    ![run, job].every((id) => Number.isSafeInteger(id) && id > 0) ||
    ![lines, branches, functions].every(
      (percent) => Number.isFinite(percent) && percent >= 0 && percent <= 100,
    )
  )
    throw Error('Invalid core coverage snapshot.')
  const label = 'Core lines @ ' + commit.slice(0, 7)
  const value = lines.toFixed(2) + '%'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="211" height="20" role="img" aria-label="${label}: ${value}">
  <title>${label}: ${value}</title>
  <rect x="0" y="0" width="211" height="20" rx="3" fill="#40464e"/>
  <rect x="148" y="0" width="63" height="20" rx="3" fill="#136b52"/>
  <g fill="#fff" font-family="Verdana, sans-serif" font-size="11" text-anchor="middle">
    <text x="74" y="14">${label}</text>
    <text x="179.5" y="14">${value}</text>
  </g>
</svg>
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync(
    imageFile,
    renderCoverageBadge(JSON.parse(readFileSync(snapshotFile, 'utf8'))),
  )
