import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const repo = 'paulte/scoutgovreformat'
const sha = /^[0-9a-f]{40}$/
const maxFiles = 32
const maxFileBytes = 192 * 1024
const maxTotalBytes = 512 * 1024
const validPath = /^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/
const sensitive =
  /^(?:\.github\/|\.githooks\/|scripts\/|\.nvmrc$|\.format-baseline\.json$|\.prettier|(?:package(?:-lock)?\.json|npm-shrinkwrap\.json)$)/
const excluded =
  /(?:^|\/)(?:dist|build|coverage|fixtures|vendor|node_modules)\/|^site\/(?:index\.html|offline\.html|app\.bundle\.mjs)$|\.min\.(?:js|css)$/

function pathOK(path) {
  return (
    typeof path === 'string' &&
    path.length <= 240 &&
    validPath.test(path) &&
    path.split('/').every((part) => part !== '.' && part !== '..')
  )
}

function canFormat(path) {
  return (
    !excluded.test(path) &&
    /^(?:docs\/|specs\/|site\/|test\/|README\.md$)/.test(path) &&
    /\.(?:m?js|css|html|json|md|ya?ml)$/.test(path)
  )
}

export function gitBlobSHA(value) {
  const body = Buffer.from(value, 'utf8')
  return createHash('sha1')
    .update('blob ' + body.length + '\0')
    .update(body)
    .digest('hex')
}

function fail(reason) {
  return { status: 'blocked', reason }
}

export async function planPRRepair(
  { pr, eventHead, mainHead, files },
  formatSource,
) {
  if (
    pr?.state !== 'open' ||
    pr.draft !== false ||
    pr.user?.login !== 'paulte' ||
    !Number.isSafeInteger(pr.number) ||
    pr.number < 1 ||
    pr.base?.ref !== 'main' ||
    pr.base.repo?.full_name !== repo ||
    pr.head?.repo?.full_name !== repo ||
    pr.head.repo.fork !== false ||
    typeof pr.head.ref !== 'string' ||
    !/^(?:ci|docs|feature|fix|test)\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(
      pr.head.ref,
    ) ||
    !sha.test(pr.head.sha ?? '') ||
    !sha.test(mainHead ?? '') ||
    pr.base.sha !== mainHead ||
    eventHead !== pr.head.sha
  ) {
    return { status: 'skip', reason: 'PR or exact event head is not eligible' }
  }
  if (
    !Array.isArray(files) ||
    files.length > maxFiles ||
    files.length !== pr.changed_files ||
    typeof formatSource !== 'function'
  ) {
    return fail('Incomplete or unsupported changed-file inventory')
  }

  let total = 0
  let outputTotal = 0
  const edits = []
  const seen = new Set()
  for (const file of files) {
    const { path, previousPath, status, mode, blob, content } = file ?? {}
    if (
      !pathOK(path) ||
      seen.has(path) ||
      (previousPath !== undefined && !pathOK(previousPath))
    ) {
      return fail('Invalid or duplicate path in changed-file inventory')
    }
    seen.add(path)
    if (
      sensitive.test(path) ||
      (previousPath && sensitive.test(previousPath))
    ) {
      return fail('Verification-control changes require the PR author')
    }
    if (
      ![
        'added',
        'modified',
        'removed',
        'renamed',
        'copied',
        'changed',
      ].includes(status) ||
      (status === 'renamed' && previousPath === undefined)
    ) {
      return fail('Unknown changed-file status')
    }
    if (!['added', 'modified'].includes(status) || !canFormat(path)) continue
    if (
      mode !== '100644' ||
      !sha.test(blob ?? '') ||
      typeof content !== 'string' ||
      /[\uD800-\uDFFF]/u.test(content) ||
      content.includes('\0')
    ) {
      return fail('Included file is not a regular UTF-8 source blob')
    }
    const size = Buffer.byteLength(content)
    total += size
    if (
      size > maxFileBytes ||
      total > maxTotalBytes ||
      gitBlobSHA(content) !== blob
    ) {
      return fail('Size limit or exact Git blob identity could not be verified')
    }
    let next
    try {
      next = await formatSource(content, path)
      if (
        typeof next !== 'string' ||
        /[\uD800-\uDFFF]/u.test(next) ||
        next.includes('\0') ||
        Buffer.byteLength(next) > maxFileBytes ||
        (outputTotal += Buffer.byteLength(next)) > maxTotalBytes ||
        (await formatSource(next, path)) !== next
      ) {
        return fail('Repair failed output or idempotence validation')
      }
    } catch {
      return fail('A file requires manual review; no repair planned')
    }
    if (next !== content)
      edits.push({ path, mode, beforeBlob: blob, content: next })
  }
  return edits.length
    ? {
        status: 'repair',
        pullRequest: pr.number,
        branch: pr.head.ref,
        expectedHead: eventHead,
        expectedMain: mainHead,
        edits,
      }
    : { status: 'clean' }
}

async function readInput(stream) {
  const chunks = []
  let size = 0
  for await (const chunk of stream) {
    size += chunk.length
    if (size > 4 * 1024 * 1024) throw Error('Envelope exceeds byte budget')
    chunks.push(chunk)
  }
  return JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
  )
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  let result
  try {
    const input = await readInput(process.stdin)
    let formatter
    result = await planPRRepair(input, async (...args) => {
      formatter ??= (await import('./style.mjs')).formatSource
      return formatter(...args)
    })
  } catch {
    result = fail('Envelope could not be read')
  }
  process.stdout.write(JSON.stringify(result) + '\n')
  if (result.status === 'blocked') process.exitCode = 1
}
