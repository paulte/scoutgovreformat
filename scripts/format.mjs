import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { fileURLToPath } from 'node:url'

function inspect(path, root, writing) {
  for (let parent = dirname(path); parent !== root; parent = dirname(parent)) {
    if (parent === dirname(parent) || !lstatSync(parent).isDirectory())
      throw Error('unsafe parent directory')
  }
  const info = lstatSync(path)
  if (!info.isFile() || (writing && info.nlink !== 1))
    throw Error('not a safe regular file')
  return info
}

export function replaceFile({ path, root, info, raw, next }) {
  const temp = mkdtempSync(join(dirname(path), '.scout-format-'))
  try {
    const staged = join(temp, 'formatted')
    writeFileSync(staged, next, { flag: 'wx', mode: info.mode & 0o777 })
    chmodSync(staged, info.mode & 0o777)
    const current = inspect(path, root, true)
    if (
      current.dev !== info.dev ||
      current.ino !== info.ino ||
      current.mode !== info.mode ||
      !readFileSync(path).equals(raw)
    ) {
      throw Error('file changed after scan; rerun the formatter')
    }
    renameSync(staged, path)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

function main() {
  const [mode, ...args] = process.argv.slice(2)
  if (!['--check', '--write'].includes(mode) || args.length !== 0) {
    console.error('Usage: node scripts/format.mjs --check|--write')
    process.exit(2)
  }

  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
    encoding: 'utf8',
  }).trimEnd()
  const files = [
    ...new Set(
      execFileSync('git', ['ls-files', '-z'], {
        cwd: root,
        encoding: 'utf8',
      }).split('\0'),
    ),
  ]
    .filter(
      (file) =>
        /\.(?:css|mjs|md|json)$/.test(file) &&
        !file.startsWith('test/fixtures/'),
    )
    .sort()
  const pending = []
  let failed = false

  for (const file of files) {
    const name = JSON.stringify(file)
    try {
      const path = resolve(root, file)
      let info
      try {
        info = inspect(path, root, mode === '--write')
      } catch (error) {
        if (error.code === 'ENOENT') continue
        throw error
      }
      const raw = readFileSync(path)
      const input = new TextDecoder('utf-8', {
        fatal: true,
        ignoreBOM: true,
      }).decode(raw)
      let next = input
      if (file.endsWith('.json')) {
        try {
          JSON.parse(input)
        } catch {
          throw Error('invalid JSON; correct it manually')
        }
        next = input.replace(/[ \t]+(?=\r?$)/gm, '')
      }
      if (next) {
        const eol =
          next.match(/\r?\n$/)?.[0] ?? next.match(/\r?\n/)?.[0] ?? '\n'
        next = next.replace(/(?:\r?\n)*$/, eol)
      }
      if (input !== next) pending.push({ path, root, info, raw, next, name })
    } catch (error) {
      console.error(name + ': ' + (error.code ?? error.message))
      failed = true
    }
  }

  if (failed) {
    process.exitCode = 1
  } else if (mode === '--check' && pending.length) {
    for (const { name } of pending) console.error(name + ': formatting differs')
    console.error(
      'Run npm run format:fix locally, review the diff, and commit it.',
    )
    process.exitCode = 1
  } else if (mode === '--write') {
    for (const file of pending) {
      try {
        replaceFile(file)
        console.log('Formatted ' + file.name)
      } catch (error) {
        console.error(file.name + ': ' + (error.code ?? error.message))
        process.exitCode = 1
        break
      }
    }
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main()
