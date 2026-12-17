import { execFileSync } from 'node:child_process'

const commitSha = /^[0-9a-f]{40}$/
const maxInterveningCommits = 8

export function docsOnlyContinuation(source, current, git) {
  if (!commitSha.test(source ?? '') || !commitSha.test(current ?? ''))
    return false
  if (source === current) return true

  try {
    const chain = git([
      'rev-list',
      '--first-parent',
      '--max-count=' + (maxInterveningCommits + 1),
      current,
    ])
      .trim()
      .split('\n')
    const sourceIndex = chain.indexOf(source)
    if (
      chain.length > maxInterveningCommits + 1 ||
      chain[0] !== current ||
      sourceIndex < 1 ||
      !chain.every((commit) => commitSha.test(commit)) ||
      new Set(chain).size !== chain.length
    )
      return false

    for (let i = 0; i < sourceIndex; i++) {
      const result = git(['classify', chain[i + 1], chain[i]])
      if (result !== 'true\n') return false
    }
    return true
  } catch {
    return false
  }
}

export function proveDocsOnlyContinuation(source, current, cwd) {
  return docsOnlyContinuation(source, current, ([command, ...args]) =>
    command === 'classify'
      ? execFileSync('bash', ['scripts/docs-only-diff.sh', 'push', ...args], {
          cwd,
          encoding: 'utf8',
          timeout: 10_000,
        })
      : execFileSync('git', ['--no-replace-objects', command, ...args], {
          cwd,
          encoding: 'utf8',
          timeout: 10_000,
        }),
  )
}
