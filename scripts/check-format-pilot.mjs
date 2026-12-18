import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { check, resolveConfig } from 'prettier'
import { file } from './pr-repair-pilot.mjs'

const commit = /^[a-f0-9]{40}$/

export async function checkFormatPilot(base, head, git) {
  if (!commit.test(base ?? '') || !commit.test(head ?? '')) {
    throw new Error('Invalid pilot commit')
  }
  if (git('merge-base', base, head).trim() !== base) return 'skip'
  if (
    git('diff', '--name-status', '--no-renames', '-z', base, head, '--') !==
    'A\0' + file + '\0'
  ) {
    return 'skip'
  }
  const tree = git('ls-tree', '-z', head, '--', file)
  const [mode, path] = tree.split('\t')
  if (!/^100644 blob [a-f0-9]{40}$/.test(mode) || path !== file + '\0') {
    return 'skip'
  }
  const text = git('show', head + ':' + file)
  const options = await resolveConfig(file)
  return (await check(text, { ...options, filepath: file })) ? 'pass' : 'fix'
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const result = await checkFormatPilot(
    process.argv[2],
    process.argv[3],
    (...args) => execFileSync('git', args, { encoding: 'utf8' }),
  )
  if (result === 'fix') {
    console.error('The disposable formatting pilot fixture needs repair.')
    process.exitCode = 1
  } else {
    console.log('Disposable formatting pilot check: ' + result)
  }
}
