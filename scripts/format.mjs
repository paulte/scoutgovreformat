import {execFileSync} from 'node:child_process'
import {lstatSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'

const [mode, ...args] = process.argv.slice(2)
if (!['--check', '--write'].includes(mode) || args.length !== 0) {
  console.error('Usage: node scripts/format.mjs --check|--write')
  process.exit(2)
}

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {encoding: 'utf8'}).trimEnd()
const files = [...new Set(execFileSync('git', ['ls-files', '-z'], {cwd: root, encoding: 'utf8'}).split('\0'))]
  .filter(file => /\.(?:css|mjs|md|json|ya?ml)$/.test(file) && !file.startsWith('test/fixtures/'))
  .sort()
const pending = []
let failed = false

for (const file of files) {
  const name = JSON.stringify(file)
  try {
    const path = resolve(root, file)
    for (let parent = dirname(path); parent !== root; parent = dirname(parent)) {
      if (parent === dirname(parent) || !lstatSync(parent).isDirectory()) throw Error('unsafe parent directory')
    }
    const info = lstatSync(path)
    if (!info.isFile() || (mode === '--write' && info.nlink !== 1)) throw Error('not a safe regular file')
    const raw = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(readFileSync(path))
    let next = raw
    if (file.endsWith('.json')) {
      try {
        JSON.parse(raw)
      } catch {
        throw Error('invalid JSON; correct it manually')
      }
      next = raw.replace(/[ \t]+(?=\r?$)/gm, '')
    }
    if (next) next = next.replace(/(?:\r?\n)*$/, '\n')
    if (raw !== next) pending.push({path, next, name})
  } catch (error) {
    console.error(name + ': ' + (error.code ?? error.message))
    failed = true
  }
}

if (failed) {
  process.exitCode = 1
} else if (mode === '--check' && pending.length) {
  for (const {name} of pending) console.error(name + ': formatting differs')
  console.error('Run npm run format:fix locally, review the diff, and commit it.')
  process.exitCode = 1
} else if (mode === '--write') {
  for (const {path, next, name} of pending) {
    writeFileSync(path, next)
    console.log('Formatted ' + name)
  }
}
