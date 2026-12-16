import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { buildSync } from 'esbuild'

const outputDirectory =
  process.argv[2] === '--output-dir' ? process.argv[3] : 'site'
if (!outputDirectory) throw Error('An output directory is required.')
const read = (name) => readFileSync('site/' + name, 'utf8')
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
    SCOUT_RULES_FINGERPRINT: JSON.stringify(
      createHash('sha256')
        .update(readFileSync('site/governance-rules.json'))
        .digest('hex'),
    ),
  },
})
// Preserve bundled library notices in both published and standalone copies.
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
const css = read('style.css')
const hash = (value) =>
  "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"
const html = read('index.html')
  .replace("script-src 'self'", 'script-src ' + hash(code))
  .replace("style-src 'self'", 'style-src ' + hash(css))
  .replace(
    '<link rel="stylesheet" href="./style.css">',
    () => '<style>' + css + '</style>',
  )
  .replace(
    '<script type="module" src="./app.bundle.mjs"></script>',
    () => '<script type="module">' + code + '</script>',
  )
  .replace(/<a id="offline".*?<\/a>/, 'Offline edition')
  .replace(/<a id="setup-(?:script|scouts)-link"[^>]*>([^<]*)<\/a>/g, '$1')
writeFileSync(join(outputDirectory, 'offline.html'), html)
