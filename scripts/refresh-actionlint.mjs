import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  rmdir,
  stat,
  writeFile,
} from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const platforms = ['darwin_amd64', 'darwin_arm64', 'linux_amd64', 'linux_arm64']
const maxArchive = 16 * 1024 * 1024
const get = async (url) =>
  (
    await promisify(execFile)(
      'curl',
      [
        '-q',
        '-fsSL',
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        '--max-redirs',
        '4',
        '--connect-timeout',
        '15',
        '--max-time',
        '60',
        '--max-filesize',
        String(maxArchive),
        url,
      ],
      { encoding: 'buffer', maxBuffer: maxArchive },
    )
  ).stdout

export async function verifiedPins(version, download = get) {
  if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version))
    throw Error('Use a numeric actionlint version.')
  const tag = 'v' + version
  const release = JSON.parse(
    await download(
      'https://api.github.com/repos/rhysd/actionlint/releases/tags/' + tag,
    ),
  )
  if (
    release.tag_name !== tag ||
    release.draft !== false ||
    release.prerelease !== false ||
    !Array.isArray(release.assets)
  ) {
    throw Error('Expected the matching public stable actionlint release.')
  }
  const pins = {}
  for (const platform of platforms) {
    const name = 'actionlint_' + version + '_' + platform + '.tar.gz'
    const assets = release.assets.filter((asset) => asset.name === name)
    if (
      assets.length !== 1 ||
      !/^sha256:[a-f0-9]{64}$/.test(assets[0].digest)
    ) {
      throw Error('Missing, duplicate, or invalid official digest for ' + name)
    }
    const archive = await download(
      'https://github.com/rhysd/actionlint/releases/download/' +
        tag +
        '/' +
        name,
    )
    const digest = createHash('sha256').update(archive).digest('hex')
    if (assets[0].digest !== 'sha256:' + digest)
      throw Error('Archive digest mismatch for ' + name)
    pins[platform] = digest
  }
  return pins
}

export function renderSetup(source, version, pins) {
  function replaceUnique(input, pattern, change) {
    if ([...input.matchAll(pattern)].length !== 1)
      throw Error('Unexpected actionlint setup layout.')
    return input.replace(pattern, change)
  }
  let output = replaceUnique(
    source,
    /^version=\d+\.\d+\.\d+$/gm,
    () => 'version=' + version,
  )
  for (const platform of platforms) {
    if (!/^[a-f0-9]{64}$/.test(pins[platform]))
      throw Error('Invalid pin for ' + platform)
    const pattern = new RegExp(
      '^(  target=' + platform + '\n  digest=)[a-f0-9]{64}(?=\n  ;;$)',
      'gm',
    )
    output = replaceUnique(
      output,
      pattern,
      (_match, prefix) => prefix + pins[platform],
    )
  }
  return output
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const version = process.argv[2]
    if (process.argv.length !== 3)
      throw Error('Usage: node scripts/refresh-actionlint.mjs X.Y.Z')
    const path = fileURLToPath(new URL('./setup.sh', import.meta.url))
    const lock = join(dirname(path), '.actionlint-refresh.lock')
    await mkdir(lock)
    try {
      const original = await readFile(path, 'utf8')
      const output = renderSetup(original, version, await verifiedPins(version))
      if (output !== original) {
        const temp = await mkdtemp(join(dirname(path), '.actionlint-refresh-'))
        try {
          const candidate = join(temp, 'setup.sh')
          await writeFile(candidate, output, {
            mode: (await stat(path)).mode & 0o777,
            flag: 'wx',
          })
          if ((await readFile(path, 'utf8')) !== original)
            throw Error('setup.sh changed during refresh.')
          await rename(candidate, path)
        } finally {
          await rm(temp, { recursive: true, force: true })
        }
      }
    } finally {
      await rmdir(lock)
    }
    console.log(
      'Verified actionlint ' + version + ' archives for all four platforms.',
    )
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
