import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import { eligible, formatSource } from '../scripts/style.mjs'

const origin = fileURLToPath(new URL('../', import.meta.url))

function sandbox(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'scout-prettier-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const run = (command, ...args) =>
    spawnSync(command, args, { cwd, encoding: 'utf8' })
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
  const put = (file, value) => {
    const path = join(cwd, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, value)
  }
  const read = (file) => readFileSync(join(cwd, file), 'utf8')
  git('init', '-q')
  git('config', 'user.name', 'Formatting Test')
  git('config', 'user.email', 'format@example.org')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'core.hooksPath', '.git/hooks')
  git('config', '--unset', 'core.hooksPath')
  for (const file of [
    '.githooks/pre-commit',
    'scripts/style.mjs',
    'scripts/format.mjs',
    'scripts/install-hooks.sh',
  ]) {
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    copyFileSync(join(origin, file), join(cwd, file))
  }
  symlinkSync(join(origin, 'node_modules'), join(cwd, 'node_modules'), 'dir')
  put('.format-baseline.json', '{}\n')
  return { cwd, run, git, put, read }
}

test('STYLE-1 fixes six authored formats idempotently and preserves content-sensitive whitespace', async () => {
  const examples = {
    'example.js': 'const   value=1;',
    'example.yaml': 'values:  [1,2]\nmessage: |+\n  keep\n\n',
    'example.html': '<span  class="sample">one</span><span>two</span>',
    'example.md': '#   Sample\n\nA hard break  \nkept\n',
    'example.css': '.test{color:red}',
    'example.json': '{"keep":1234567890123456789012345}',
  }
  for (const [file, source] of Object.entries(examples)) {
    const fixed = await formatSource(source, file)
    assert.notEqual(fixed, source, file)
    assert.equal(await formatSource(fixed, file), fixed, file)
    if (file.endsWith('.md')) assert.match(fixed, /break {2}\nkept/)
    if (file.endsWith('.html')) assert.match(fixed, /one<\/span><span>two/)
    if (file.endsWith('.yaml'))
      assert.ok(fixed.endsWith('message: |+\n  keep\n\n'))
    if (file.endsWith('.json')) assert.match(fixed, /1234567890123456789012345/)
  }
  await assert.rejects(
    formatSource('message: |+\n  no final newline', 'example.yaml'),
    /manual review/,
  )
})

test('STYLE-2 CI mode does not write and the fix leaves excluded bytes intact', (t) => {
  const f = sandbox(t)
  f.put('example.js', 'const   value=1;')
  for (const file of [
    'test/fixtures/raw.html',
    'site/index.html',
    'package-lock.json',
    'dist/output.html',
  ]) {
    assert.equal(eligible(file), false, file)
    f.put(file, 'keep  bytes')
    f.git('add', file)
  }
  f.git('add', 'example.js')
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--check').status,
    1,
  )
  assert.equal(f.read('example.js'), 'const   value=1;')
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--write').status,
    0,
  )
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--check').status,
    0,
  )
  assert.equal(f.read('test/fixtures/raw.html'), 'keep  bytes')
  assert.equal(f.read('site/index.html'), 'keep  bytes')
  assert.equal(f.read('package-lock.json'), 'keep  bytes')
  assert.equal(f.read('dist/output.html'), 'keep  bytes')
})

test('STYLE-3 real Git hook fixes staged files without staging or touching unstaged files', (t) => {
  const f = sandbox(t)
  f.put('chosen.js', 'const chosen=1;')
  f.put('untouched.js', 'const untouched = 1\n')
  f.git('add', 'chosen.js', 'untouched.js')
  f.git('commit', '--no-verify', '-m', 'initial')
  f.put('chosen.js', 'const chosen=2;')
  f.put('untouched.js', 'const  untouched=2;')
  f.git('add', 'chosen.js')
  assert.equal(f.run('sh', 'scripts/install-hooks.sh').status, 0)
  const first = f.run('git', 'commit', '-m', 'fix')
  assert.equal(first.status, 1)
  assert.match(first.stderr, /re-stage/)
  assert.equal(f.read('chosen.js'), 'const chosen = 2\n')
  assert.equal(f.git('show', ':chosen.js'), 'const chosen=2;')
  assert.equal(f.read('untouched.js'), 'const  untouched=2;')
  f.git('add', 'chosen.js')
  assert.equal(f.run('git', 'commit', '-m', 'fix').status, 0)
  assert.equal(f.git('show', 'HEAD:untouched.js'), 'const untouched = 1\n')
})

test('STYLE-3 hook refuses partial staging or invalid syntax without modifying either path', (t) => {
  const f = sandbox(t)
  f.put('chosen.js', 'const chosen=1;')
  f.put('invalid.json', '{}\n')
  f.git('add', 'chosen.js', 'invalid.json')
  f.git('commit', '--no-verify', '-m', 'initial')
  f.put('chosen.js', 'const chosen=2;')
  f.git('add', 'chosen.js')
  f.put('chosen.js', 'const chosen=3;')
  assert.equal(f.run('sh', 'scripts/install-hooks.sh').status, 0)
  const split = f.run('git', 'commit', '-m', 'blocked')
  assert.equal(split.status, 1)
  assert.match(split.stderr, /Partially staged/)
  assert.equal(f.read('chosen.js'), 'const chosen=3;')
  assert.equal(f.git('show', ':chosen.js'), 'const chosen=2;')
  f.git('add', 'chosen.js')
  f.put('invalid.json', '{broken}')
  f.git('add', 'invalid.json')
  assert.equal(f.run('git', 'commit', '-m', 'invalid').status, 1)
  assert.equal(f.read('chosen.js'), 'const chosen=3;')
  assert.equal(f.git('show', ':invalid.json'), '{broken}')
})

test('STYLE-4 explicit hook install does not displace existing hook configuration', (t) => {
  const f = sandbox(t)
  f.git('config', 'core.hooksPath', 'existing')
  assert.equal(f.run('sh', 'scripts/install-hooks.sh').status, 1)
  assert.equal(f.git('config', 'core.hooksPath').trim(), 'existing')
  f.git('config', '--unset', 'core.hooksPath')
  f.put('.git/hooks/pre-push', 'keep this hook')
  assert.equal(f.run('sh', 'scripts/install-hooks.sh').status, 1)
  assert.equal(f.read('.git/hooks/pre-push'), 'keep this hook')
})

test('STYLE-2 grandfathering applies only to the exact legacy bytes and fixes never expand it', (t) => {
  const f = sandbox(t)
  const initial = 'const unchanged=1;\n'
  const manifest = JSON.stringify({
    'legacy.js': createHash('sha256').update(initial).digest('hex'),
  })
  f.put('.format-baseline.json', manifest)
  f.put('legacy.js', initial)
  f.git('add', 'legacy.js', '.format-baseline.json')
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--check').status,
    0,
  )
  f.put('legacy.js', 'const unchanged=2;\n')
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--check').status,
    1,
  )
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--write').status,
    0,
  )
  assert.equal(f.read('legacy.js'), 'const unchanged = 2\n')
  assert.equal(f.read('.format-baseline.json'), manifest)
})
