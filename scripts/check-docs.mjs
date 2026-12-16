import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function inspectMarkdown(source, file, exists) {
  const problems = []
  const lines = source.split(/\r?\n/)
  let fence
  for (const [index, line] of lines.entries()) {
    const lineNumber = index + 1
    const report = (message) =>
      problems.push(file + ':' + lineNumber + ': ' + message)
    const marker = line.match(/^\s*([~]{3,}|[\x60]{3,})(.*)$/)
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence.mark &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      ) {
        fence = undefined
      }
      continue
    }
    if (marker) {
      fence = { mark: marker[1][0], length: marker[1].length, lineNumber }
      continue
    }
    if (/^(?:<{7}(?:\s|$)|={7}$|>{7}(?:\s|$))/.test(line)) {
      report('unresolved merge conflict')
    }
    const withoutCode = line.replace(/([\x60]+).*?\1/g, '')
    for (const link of withoutCode.matchAll(
      /\[[^\]\n]+\]\((?:<([^>\n]+)>|([^\s)]+))(?:\s+["'][^"']*["'])?\)/g,
    )) {
      const url = link[1] ?? link[2]
      if (/^(?:#|[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) continue
      let path
      try {
        path = decodeURIComponent(url.split(/[?#]/)[0])
      } catch {
        report('invalid link encoding: ' + url)
        continue
      }
      if (!path) continue
      const absolute = path.startsWith('/')
      const target = posix
        .normalize(
          absolute ? path.slice(1) : posix.join(posix.dirname(file), path),
        )
        .replace(/\/$/, '')
      if (target === '..' || target.startsWith('../') || !exists(target)) {
        report('broken repository link: ' + url)
      }
    }
  }
  if (fence)
    problems.push(file + ':' + fence.lineNumber + ': unclosed Markdown fence')
  return problems
}

export function checkRepositoryDocs() {
  const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
  const paths = new Set(['.'])
  for (const file of tracked) {
    paths.add(file)
    for (
      let dir = posix.dirname(file);
      dir !== '.' && !paths.has(dir);
      dir = posix.dirname(dir)
    ) {
      paths.add(dir)
    }
  }
  const docs = tracked.filter((file) => /\.md$/i.test(file))
  const errors = docs.flatMap((file) =>
    inspectMarkdown(readFileSync(file, 'utf8'), file, (path) =>
      paths.has(path),
    ),
  )
  return { docs: docs.length, errors }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { docs, errors } = checkRepositoryDocs()
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  } else {
    console.log('Verified ' + docs + ' Markdown files')
  }
}
