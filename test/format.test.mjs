import assert from 'node:assert/strict'
import {spawnSync, execFileSync} from 'node:child_process'
import {mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync, symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import test from 'node:test'

const cli = fileURLToPath(new URL('../scripts/format.mjs', import.meta.url))
function fixture(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), 'scout-format-'))
  t.after(() => rmSync(cwd, {recursive: true, force: true}))
  execFileSync('git', ['init', '-q'], {cwd})
  for (const [file, data] of Object.entries(files)) {
    const parts = file.split('/').slice(0, -1)
    mkdirSync(join(cwd, ...parts), {recursive: true})
    writeFileSync(join(cwd, file), data)
  }
  execFileSync('git', ['add', '.'], {cwd})
  return {
    cwd,
    run: mode => spawnSync(process.execPath, [cli, mode], {cwd, encoding: 'utf8'}),
    read: file => readFileSync(join(cwd, file), 'utf8'),
  }
}

test('FORMAT-1 check never writes, fix is deterministic and preserves interior content', t => {
  const doc = 'A Markdown hard break  \nsecond line'
  const source = 'const literal = "  "\n\n'
  const json = '{\n  "value": 12345678901234567890  \n}'
  const f = fixture(t, {'read me.md': doc, 'app.mjs': source, 'data.json': json, 'test/fixtures/example.json': 'raw'})
  writeFileSync(join(f.cwd, 'untracked.md'), 'untouched')
  assert.equal(f.run('--check').status, 1)
  assert.equal(f.read('read me.md'), doc)
  assert.equal(f.read('data.json'), json)
  assert.equal(f.run('--write').status, 0)
  assert.equal(f.run('--check').status, 0)
  assert.equal(f.run('--write').stdout, '')
  assert.equal(f.read('read me.md'), doc + '\n')
  assert.equal(f.read('app.mjs'), source.slice(0, -1))
  assert.equal(f.read('data.json'), '{\n  "value": 12345678901234567890\n}\n')
  assert.equal(f.read('test/fixtures/example.json'), 'raw')
  assert.equal(f.read('untracked.md'), 'untouched')
})

test('FORMAT-2 refuses invalid JSON and symlinks without making partial fixes', t => {
  const f = fixture(t, {'a.md': 'missing final newline', 'z.json': '{invalid'})
  assert.equal(f.run('--write').status, 1)
  assert.equal(f.read('a.md'), 'missing final newline')
  rmSync(join(f.cwd, 'z.json'))
  symlinkSync('a.md', join(f.cwd, 'z.json'))
  const result = f.run('--write')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /not a safe regular file/)
  assert.equal(f.read('a.md'), 'missing final newline')
})

test('FORMAT-3 shared test invokes the read-only formatter', () => {
  const {scripts} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(scripts['format:check'], 'node scripts/format.mjs --check')
  assert.equal(scripts['format:fix'], 'node scripts/format.mjs --write')
  assert.ok(scripts.test.split(' && ').includes('npm run format:check'))
})
