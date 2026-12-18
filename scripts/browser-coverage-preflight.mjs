import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

export function mappedTarget(entry, define) {
  // Local-only experiment. The comparison with the staged page below must
  // succeed; changing build flags silently invalidates offset attribution.
  const { outputFiles, metafile } = buildSync({
    entryPoints: [entry],
    outfile: 'coverage-probe.js',
    bundle: true,
    format: 'iife',
    platform: 'browser',
    minify: true,
    legalComments: 'inline',
    sourcemap: 'external',
    metafile: true,
    write: false,
    define,
  })
  const code = outputFiles.find((file) => file.path.endsWith('.js')).text
  const map = JSON.parse(
    outputFiles.find((file) => file.path.endsWith('.js.map')).text,
  )
  const inputs = Object.values(metafile.outputs).find(
    (file) => file.entryPoint === entry,
  ).inputs
  const firstParty = Object.keys(inputs)
    .filter(
      (name) => name.startsWith('site/') && inputs[name].bytesInOutput > 0,
    )
    .sort()
  for (const name of firstParty)
    assert.ok(map.sources.includes(name), 'No source mapping for ' + name)
  return { code, map, firstParty }
}

export function checkStagedCode(staged, generated) {
  const notices = /^\/\* Bundled third-party notices\n[\s\S]*?\*\/\n/.exec(
    staged,
  )?.[0]
  assert.ok(notices, 'Missing expected third-party notices prefix')
  assert.equal(
    staged.slice(notices.length) === generated,
    true,
    'Mapped page and embedded worker do not match the built asset',
  )
  return notices.split('\n').length - 1
}

export function browserCoveragePreflight(staged) {
  const worker = mappedTarget('site/scout-worker.mjs')
  const page = mappedTarget('site/app.mjs', {
    SCOUT_WORKER_SOURCE: JSON.stringify(worker.code),
  })
  const pageLineOffset = checkStagedCode(staged, page.code)
  return {
    status: 'mapping-preflight-only',
    stagedSha256: createHash('sha256').update(staged).digest('hex'),
    targets: {
      page: {
        firstParty: page.firstParty,
        generatedLineOffset: pageLineOffset,
      },
      worker: {
        firstParty: worker.firstParty,
        generatedLineOffset: 0,
      },
    },
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const file = process.argv[2] ?? 'site/app.bundle.mjs'
  console.log(
    JSON.stringify(
      browserCoveragePreflight(readFileSync(file, 'utf8')),
      null,
      2,
    ),
  )
}
