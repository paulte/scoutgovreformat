import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { join, resolve } from 'node:path'

export const assetTypes = Object.freeze({
  'index.html': 'text/html',
  'style.css': 'text/css',
  'app.bundle.mjs': 'text/javascript',
})
const names = [...Object.keys(assetTypes), '_headers'].sort()
const directives = new Map(
  Object.entries({
    'default-src': "'none'",
    'script-src': "'self'",
    'style-src': "'self'",
    'connect-src': "'none'",
    'worker-src': 'blob:',
    'frame-src': "'none'",
    'object-src': "'none'",
    'base-uri': "'none'",
    'form-action': "'none'",
    'frame-ancestors': "'none'",
  }),
)
const otherHeaders = new Map(
  Object.entries({
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
    'permissions-policy':
      'camera=(), microphone=(), geolocation=(), clipboard-read=()',
  }),
)

// Supports only this site's single Cloudflare Pages /* rule; fail closed if the
// format evolves, rather than silently dropping an unsupported rule.
export function readPolicy(source) {
  const lines = source
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trimStart().startsWith('#'))
  if (lines.shift() !== '/*') throw Error('Expected one /* rule in _headers')
  const headers = new Map()
  for (const line of lines) {
    const field = line.match(/^[ \t]+([A-Za-z0-9-]+):[ \t]*([\x20-\x7e]+)$/)
    if (!field) throw Error('Unsupported _headers rule or field')
    const name = field[1].toLowerCase()
    if (headers.has(name)) throw Error('Duplicate header: ' + name)
    headers.set(name, field[2].trim())
  }
  if (headers.size !== otherHeaders.size + 1)
    throw Error('Unexpected or missing _headers fields')
  for (const [name, value] of otherHeaders) {
    if (headers.get(name) !== value)
      throw Error('Unexpected or missing policy: ' + name)
  }
  const csp = headers.get('content-security-policy')
  if (!csp) throw Error('Missing Content-Security-Policy')
  const seen = new Set()
  for (const rule of csp
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)) {
    const [name, ...values] = rule.split(/ +/)
    if (
      seen.has(name) ||
      !directives.has(name) ||
      directives.get(name) !== values.join(' ')
    ) {
      throw Error('Unexpected CSP directive or source')
    }
    seen.add(name)
  }
  if (seen.size !== directives.size) throw Error('Missing CSP directive')
  return Object.fromEntries(headers)
}

function readFiles(root, strict) {
  if (!lstatSync(root).isDirectory())
    throw Error('Expected a real staging directory')
  const entries = new Map(
    readdirSync(root, { withFileTypes: true }).map((entry) => [
      entry.name,
      entry,
    ]),
  )
  if (
    (strict && entries.size !== names.length) ||
    names.some((name) => !entries.get(name)?.isFile())
  ) {
    throw Error(
      'Staging directory must contain exactly four regular release files: ' +
        names.join(', '),
    )
  }
  const bytes = new Map(
    names.map((name) => [name, readFileSync(join(root, name))]),
  )
  for (const [name, body] of bytes)
    if (!body.length && name !== '_headers') throw Error('Empty staged asset')
  return bytes
}

export function readStage(directory, strict = true) {
  const root = resolve(directory)
  const bytes = readFiles(root, strict)
  const recheck = readFiles(root, strict)
  if (names.some((name) => !bytes.get(name).equals(recheck.get(name)))) {
    throw Error(
      'Candidate changed during snapshot; retry from an immutable directory',
    )
  }
  const assets = new Map(
    Object.entries(assetTypes).map(([name, type]) => [
      '/' + name,
      { type, body: bytes.get(name) },
    ]),
  )
  return { assets, headers: readPolicy(bytes.get('_headers').toString('utf8')) }
}

export async function withStage(args, use) {
  const explicit = args.length === 2 && args[0] === '--stage' && args[1]
  if (!explicit && args.length)
    throw Error('Usage: node scripts/browser.mjs [--stage DIRECTORY]')
  return await use(readStage(explicit ? args[1] : 'site', Boolean(explicit)))
}

export async function withStageServer({ assets, headers }, use) {
  const server = createServer((req, res) => {
    if (req.method !== 'GET') return res.writeHead(405, headers).end()
    if (req.url === '/favicon.ico') return res.writeHead(204, headers).end()
    const asset = assets.get(req.url === '/' ? '/index.html' : req.url)
    if (!asset) return res.writeHead(404, headers).end()
    res.writeHead(200, {
      ...headers,
      'Content-Type': asset.type + '; charset=utf-8',
    })
    res.end(asset.body)
  })
  server.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    return await use('http://127.0.0.1:' + server.address().port)
  } finally {
    server.close()
  }
}
