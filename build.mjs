import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildSync } from 'esbuild'

const outputDirectory =
  process.argv[2] === '--output-dir' ? process.argv[3] : 'site'
if (!outputDirectory) throw Error('An output directory is required.')
const bundleOptions = {
  bundle: true,
  format: 'iife',
  platform: 'browser',
  minify: true,
  legalComments: 'inline',
  write: false,
}
const workerSource = buildSync({
  ...bundleOptions,
  entryPoints: ['site/scout-worker.mjs'],
}).outputFiles[0].text
const {
  outputFiles: [js],
} = buildSync({
  ...bundleOptions,
  entryPoints: ['site/app.mjs'],
  define: {
    SCOUT_WORKER_SOURCE: JSON.stringify(workerSource),
  },
})
// Preserve bundled library notices in the published bundle.
const notices = ['parse5', 'entities']
  .map(
    (name) =>
      name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'),
  )
  .join('\n')
const code =
  '/* Bundled third-party notices\n' +
  notices.replaceAll('*/', '* /') +
  '\n*/\n' +
  js.text
writeFileSync(join(outputDirectory, 'app.bundle.mjs'), code)
