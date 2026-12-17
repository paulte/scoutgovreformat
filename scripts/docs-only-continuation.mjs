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
  const env = {
    PATH: process.env.PATH,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_NO_REPLACE_OBJECTS: '1',
    GIT_TERMINAL_PROMPT: '0',
  }
  if (!commitSha.test(source ?? '') || !commitSha.test(current ?? ''))
    return false
  if (source !== current) {
    const runGit = (args) =>
      execFileSync('git', args, { cwd, env, timeout: 10_000, stdio: 'ignore' })
    try {
      runGit(['cat-file', '-e', current + '^{commit}'])
    } catch {
      try {
        runGit([
          '-c',
          'credential.helper=',
          'fetch',
          '--no-tags',
          '--no-recurse-submodules',
          '--no-write-fetch-head',
          'https://github.com/paulte/scoutgovreformat.git',
          'refs/heads/main',
        ])
        runGit(['cat-file', '-e', current + '^{commit}'])
      } catch {
        return false
      }
    }
  }
  return docsOnlyContinuation(source, current, ([command, ...args]) =>
    command === 'classify'
      ? execFileSync('bash', ['scripts/docs-only-diff.sh', 'push', ...args], {
          cwd,
          env,
          encoding: 'utf8',
          timeout: 10_000,
        })
      : execFileSync('git', ['--no-replace-objects', command, ...args], {
          cwd,
          env,
          encoding: 'utf8',
          timeout: 10_000,
        }),
  )
}
