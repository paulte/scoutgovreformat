import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { stableReleaseId, stampStableIndex } from './stable-dev-marker.mjs'

export const files = Object.freeze([
  '_headers',
  'app.bundle.mjs',
  'index.html',
  'offline.html',
  'style.css',
])
const manifestName = 'release-manifest.json'
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const commitFormat = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/

export function manifestFor(directory, sourceCommit) {
  if (!commitFormat.test(sourceCommit ?? ''))
    throw Error('A full source commit SHA is required.')
  if (!lstatSync(directory).isDirectory())
    throw Error('The release path must be a real directory.')
  const entries = readdirSync(directory, { withFileTypes: true })
  if (
    entries.length !== files.length ||
    entries.some((entry) => !entry.isFile() || !files.includes(entry.name))
  )
    throw Error(
      'The release directory must contain exactly the five allowlisted regular files.',
    )
  return {
    version: 1,
    sourceCommit,
    files: files.map((path) => {
      const bytes = readFileSync(join(directory, path))
      return { path, bytes: bytes.length, sha256: digest(bytes) }
    }),
  }
}

export function verifyArtifact(root, expectedCommit, expectedManifestDigest) {
  if (!lstatSync(root).isDirectory())
    throw Error('The artifact root must be a real directory.')
  const path = join(root, manifestName)
  if (!lstatSync(path).isFile())
    throw Error('The release manifest must be a regular file.')
  if (!/^[0-9a-f]{64}$/.test(expectedManifestDigest ?? ''))
    throw Error(
      'An independently retained SHA-256 manifest digest is required.',
    )
  const contents = readFileSync(path)
  if (digest(contents) !== expectedManifestDigest)
    throw Error(
      'The release manifest does not match the expected trusted digest.',
    )
  const declared = JSON.parse(contents.toString('utf8'))
  const actual = manifestFor(join(root, 'release'), expectedCommit)
  if (!isDeepStrictEqual(declared, actual))
    throw Error(
      'The staged artifact does not match the manifest and expected commit.',
    )
  return actual
}

function buildSnapshot(archive, dependencies, parent, label, stableId) {
  const source = join(parent, label + '-source'),
    out = join(parent, label + '-output')
  mkdirSync(source)
  mkdirSync(out)
  execFileSync('tar', ['-xf', archive, '-C', source], { stdio: 'ignore' })
  symlinkSync(dependencies, join(source, 'node_modules'), 'dir')
  for (const name of ['_headers', 'index.html', 'style.css']) {
    const path = join(source, 'site', name)
    if (!lstatSync(path).isFile())
      throw Error('A required static source is not a regular file: ' + name)
    cpSync(path, join(out, name), { errorOnExist: true, force: false })
  }
  if (stableId) {
    const index = join(out, 'index.html')
    writeFileSync(
      index,
      stampStableIndex(readFileSync(index, 'utf8'), stableId),
    )
  }
  execFileSync(process.execPath, ['offline.mjs', '--output-dir', out], {
    cwd: source,
    stdio: 'inherit',
    env: { PATH: process.env.PATH ?? '' },
  })
  return out
}

export function stageRelease(directory = process.cwd(), stableSource) {
  const root = resolve(directory),
    destination = join(root, 'dist')
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 })
  if (existsSync(destination))
    throw Error(
      'dist already exists. Move the previous artifact aside or use a fresh checkout.',
    )
  if (git('status', '--porcelain=v1', '-z', '--untracked-files=all').length)
    throw Error('Use a clean checkout of the intended release commit.')
  const sourceCommit = git('rev-parse', '--verify', 'HEAD^{commit}')
    .toString()
    .trim()
  if (!commitFormat.test(sourceCommit))
    throw Error('Could not determine the source commit.')
  const stableId =
    stableSource && stableReleaseId(sourceCommit, ...stableSource)
  const dependencies = realpathSync(join(root, 'node_modules'))
  const temporary = mkdtempSync(join(tmpdir(), 'scout-stage-'))
  try {
    const archive = join(temporary, 'source.tar')
    git('archive', '--format=tar', '--output=' + archive, sourceCommit)
    const first = buildSnapshot(
      archive,
      dependencies,
      temporary,
      'first',
      stableId,
    )
    const second = buildSnapshot(
      archive,
      dependencies,
      temporary,
      'second',
      stableId,
    )
    const manifest = manifestFor(first, sourceCommit)
    if (!isDeepStrictEqual(manifest, manifestFor(second, sourceCommit)))
      throw Error('Independent builds differ. No artifact was staged.')
    // Never replace an existing artifact. The manifest is written last and
    // verification refuses missing/partial output.
    mkdirSync(destination)
    try {
      const release = join(destination, 'release')
      mkdirSync(release)
      for (const name of files)
        cpSync(join(first, name), join(release, name), {
          errorOnExist: true,
          force: false,
        })
      const contents = JSON.stringify(manifest, null, 2) + '\n'
      writeFileSync(join(destination, manifestName), contents, { flag: 'wx' })
      return verifyArtifact(destination, sourceCommit, digest(contents))
    } catch (error) {
      rmSync(destination, { recursive: true, force: true })
      throw error
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const args = process.argv.slice(2)
    let manifest
    if (!args.length) {
      manifest = stageRelease()
    } else if (args.length === 3 && args[0] === '--stable-dev') {
      manifest = stageRelease(process.cwd(), args.slice(1))
    } else if (args.length === 3 && args[0] === '--verify') {
      manifest = verifyArtifact(resolve('dist'), args[1], args[2])
    } else {
      throw Error(
        'Usage: node scripts/release-artifact.mjs [--stable-dev <source-run> <attempt> | --verify <full-source-commit> <trusted-manifest-sha256>]',
      )
    }
    console.log(
      'Checked ' +
        manifest.files.length +
        ' staged files from ' +
        manifest.sourceCommit,
    )
    if (!args.length)
      console.log(
        'Manifest SHA-256: ' + digest(JSON.stringify(manifest, null, 2) + '\n'),
      )
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
