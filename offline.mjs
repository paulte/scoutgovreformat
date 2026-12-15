import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read = name => readFileSync('site/'+name, 'utf8')
const code = ['csv.mjs','scout-table.mjs','app.mjs'].map(name =>
  read(name).replaceAll('export function','function').replace(/^import .*\n/gm, '')).join('\n')
const css = read('style.css')
const hash = value => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"
const html = read('index.html')
  .replace("script-src 'self'", 'script-src '+hash(code))
  .replace("style-src 'self'", 'style-src '+hash(css))
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>'+css+'</style>')
  .replace('<script type="module" src="./app.mjs"></script>', () => '<script type="module">'+code+'</script>')
  .replace(/<a id="offline".*?<\/a>/, 'Offline edition')
writeFileSync('site/offline.html',html)
