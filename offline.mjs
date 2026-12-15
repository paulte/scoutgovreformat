import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {buildSync} from 'esbuild'

const read = name => readFileSync('site/'+name,'utf8')
const bundleOptions = {
  bundle:true,
  format:'iife',
  platform:'browser',
  minify:true,
  legalComments:'inline',
  write:false
}
const workerSource = buildSync({...bundleOptions,entryPoints:['site/scout-worker.mjs']}).outputFiles[0].text
const {outputFiles:[js]} = buildSync({
  ...bundleOptions,
  entryPoints:['site/app.mjs'],
  define:{SCOUT_WORKER_SOURCE:JSON.stringify(workerSource)}
})
// Preserve bundled library notices in both published and standalone copies.
const notices = ['parse5','entities'].map(name => 
  name+'\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n')
const code = '/* Bundled third-party notices\n'+notices.replaceAll('*/','* /')+'\n*/\n'+js.text
writeFileSync('site/app.bundle.mjs',code)
const css = read('style.css')
const hash = value => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"
const html = read('index.html')
  .replace("script-src 'self'", 'script-src '+hash(code))
  .replace("style-src 'self'", 'style-src '+hash(css))
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>'+css+'</style>')
  .replace('<script type="module" src="./app.bundle.mjs"></script>', () => '<script type="module">'+code+'</script>')
  .replace(/<a id="offline".*?<\/a>/, 'Offline edition')
writeFileSync('site/offline.html',html)
