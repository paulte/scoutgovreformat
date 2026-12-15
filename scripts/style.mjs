import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { format } from 'prettier'
import { parsers } from 'prettier/plugins/yaml'

import { replaceFile } from './format.mjs'

const options = {
  semi: false,
  singleQuote: true,
  proseWrap: 'preserve',
  embeddedLanguageFormatting: 'off',
  htmlWhitespaceSensitivity: 'strict',
  endOfLine: 'auto',
}
function utf8(bytes) {
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    bytes,
  )
}

const baselineDigest =
  'a11ed168e39b01818665ab23a222762f899f485f8fc6d3a04ce0bec1d0b227f3'
function loadBaseline() {
  const bytes = readFileSync(
    new URL('../.format-baseline.json', import.meta.url),
  )
  if (createHash('sha256').update(bytes).digest('hex') !== baselineDigest) {
    throw Error(
      'The initial formatting baseline changed; new exemptions are not accepted',
    )
  }
  return JSON.parse(utf8(bytes))
}

export function eligible(path) {
  return (
    /\.(?:[cm]?js|jsx|css|html|md|json|ya?ml)$/.test(path) &&
    !/(?:^|\/)(?:dist|build|coverage|fixtures|vendor|node_modules)\//.test(
      path,
    ) &&
    !/^(?:site\/(?:offline|index)\.html|site\/app\.bundle\.mjs|\.format-baseline\.json)$/.test(
      path,
    ) &&
    !/(?:^|\/)(?:package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|[\w.-]+\.min\.(?:js|css))$/.test(
      path,
    )
  )
}

export function digest(source) {
  return createHash('sha256')
    .update(source.replace(/\r\n/g, '\n'))
    .digest('hex')
}

async function yamlBlocks(source) {
  const root = await parsers.yaml.parse(source)
  const values = []
  function visit(node) {
    if (node.type === 'blockLiteral' || node.type === 'blockFolded') {
      values.push([node.type, node.chomping, node.value])
    }
    node.children?.forEach(visit)
  }
  visit(root)
  return values
}

export async function formatSource(source, path) {
  if (path.endsWith('.json')) {
    try {
      JSON.parse(source)
    } catch {
      throw Error('invalid JSON; correct it manually')
    }
  }
  const next = await format(source, { ...options, filepath: path })
  if (/\.ya?ml$/.test(path) && source !== next) {
    const before = await yamlBlocks(source)
    if (
      (before.length && !source.endsWith('\n')) ||
      JSON.stringify(before) !== JSON.stringify(await yamlBlocks(next))
    ) {
      throw Error('YAML block scalar whitespace needs manual review')
    }
  }
  return next
}

async function run(mode) {
  const baseline = loadBaseline()
  const git = (args, cwd = process.cwd()) =>
    execFileSync(
      'git',
      ['--no-optional-locks', '--literal-pathspecs', ...args],
      { cwd },
    )
  const decodePaths = (bytes) => {
    try {
      return utf8(bytes)
    } catch {
      throw Error(
        'Git reported a path that is not valid UTF-8; rename it before formatting',
      )
    }
  }
  const root = decodePaths(git(['rev-parse', '--show-toplevel'])).replace(
    /\n$/,
    '',
  )
  const staged = mode === '--staged'
  const indexSnapshot = () => git(['ls-files', '--stage', '-z'], root)
  const initialIndex = staged ? indexSnapshot() : null
  const confirmIndex = () => {
    if (staged && !initialIndex.equals(indexSnapshot())) {
      throw Error(
        'The index changed during pre-commit; review staging and retry the commit',
      )
    }
  }
  const listed =
    mode === '--staged'
      ? ['diff', '--cached', '--name-only', '--diff-filter=ACMRTU', '-z']
      : ['ls-files', '-z']
  const paths = [...new Set(decodePaths(git(listed, root)).split('\0'))]
    .filter(eligible)
    .sort()
  if (mode === '--staged') {
    const unstaged = new Set(
      decodePaths(git(['diff', '--name-only', '-z'], root)).split('\0'),
    )
    for (const name of paths) {
      if (unstaged.has(name)) {
        throw Error(
          'Partially staged file: ' +
            JSON.stringify(name) +
            '. Stage or stash its remaining edits before formatting.',
        )
      }
    }
  }

  const pending = []
  for (const name of paths) {
    const path = resolve(root, name)
    try {
      for (
        let parent = dirname(path);
        parent !== root;
        parent = dirname(parent)
      ) {
        if (parent === dirname(parent) || !lstatSync(parent).isDirectory()) {
          throw Error('unsafe parent directory')
        }
      }
      const info = lstatSync(path)
      if (!info.isFile() || (mode !== '--check' && info.nlink !== 1)) {
        throw Error('not a safe regular file')
      }
      const raw = readFileSync(path)
      const source = utf8(raw)
      if (baseline[name] === digest(source)) continue
      const next = await formatSource(source, path)
      if (source !== next) pending.push({ name, path, root, info, raw, next })
    } catch (error) {
      if (mode !== '--staged' && error.code === 'ENOENT') continue
      throw Error(
        JSON.stringify(name) +
          ': ' +
          (error.code ?? String(error.message).split('\n')[0]),
      )
    }
  }

  confirmIndex()
  if (pending.length === 0) return
  if (mode === '--check') {
    throw Error(
      'Formatting differs: ' +
        pending.map(({ name }) => JSON.stringify(name)).join(', ') +
        '. Run npm run format:fix and review the diff.',
    )
  }
  for (const file of pending) {
    confirmIndex()
    replaceFile(file)
    console.log('Formatted ' + JSON.stringify(file.name))
  }
  if (mode === '--staged') {
    confirmIndex()
    throw Error(
      'Review and re-stage the formatting fixes, then commit again. The index was not changed.',
    )
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [mode, ...args] = process.argv.slice(2)
  if (!['--check', '--write', '--staged'].includes(mode) || args.length !== 0) {
    console.error('Usage: node scripts/style.mjs --check|--write|--staged')
    process.exitCode = 2
  } else {
    try {
      await run(mode)
    } catch (error) {
      console.error(error.message)
      process.exitCode = 1
    }
  }
}
