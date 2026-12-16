import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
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

test('STYLE-2 altering the baseline does not introduce a formatting exemption', (t) => {
  const f = sandbox(t)
  const initial = 'const unchanged=1;\n'
  f.put('legacy.js', initial)
  const manifest = JSON.stringify({
    'legacy.js': createHash('sha256').update(initial).digest('hex'),
  })
  f.put('.format-baseline.json', manifest)
  f.git('add', 'legacy.js', '.format-baseline.json')
  const result = f.run(process.execPath, 'scripts/style.mjs', '--check')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /legacy.js/)
  f.git('rm', '--cached', '.format-baseline.json')
  assert.match(
    f.run(process.execPath, 'scripts/style.mjs', '--check').stderr,
    /legacy.js/,
  )
  assert.equal(f.read('legacy.js'), initial)
  assert.equal(f.read('.format-baseline.json'), manifest)
})

test('STYLE-2 invalid UTF-8 path fails the shared formatter rather than disappearing', (t) => {
  const f = sandbox(t)
  // Write the raw path into the Git index rather than relying on whether the
  // host filesystem allows checking it out.
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], {
    cwd: f.cwd,
    input: 'const x=1;\n',
    encoding: 'utf8',
  }).trim()
  execFileSync('git', ['update-index', '-z', '--index-info'], {
    cwd: f.cwd,
    input: Buffer.concat([
      Buffer.from('100644 ' + blob + '\tinvalid'),
      Buffer.from([255]),
      Buffer.from('.js\0'),
    ]),
  })
  const result = f.run(process.execPath, 'scripts/style.mjs', '--check')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /path that is not valid UTF-8/)
})

test('STYLE-3 detects a concurrent change to the staged index', (t) => {
  const f = sandbox(t)
  f.put('good.js', 'const good = 1\n')
  f.git('add', 'good.js')
  f.put('other.js', 'const other=2;')
  const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trim()
  f.put(
    'shim/git',
    '#!/bin/sh\ncase "$*" in *"diff --cached --name-only"*) "' +
      realGit +
      '" add other.js ;; esac\nexec "' +
      realGit +
      '" "$@"\n',
  )
  chmodSync(join(f.cwd, 'shim/git'), 0o755)
  const result = spawnSync(
    process.execPath,
    ['scripts/style.mjs', '--staged'],
    {
      cwd: f.cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: join(f.cwd, 'shim') + ':' + process.env.PATH,
      },
    },
  )
  assert.equal(result.status, 1)
  assert.match(result.stderr, /index changed during pre-commit/)
  assert.equal(f.git('show', ':other.js'), 'const other=2;')
})

test('FMT-1/4 staged shell and fixture JavaScript share the read-only check and fixes', (t) => {
  const f = sandbox(t)
  assert.equal(eligible('.githooks/pre-commit'), true)
  const script = '#!/bin/sh\nif true;then\ntouch unexpected\nfi\n'
  f.put('example.sh', script)
  chmodSync(join(f.cwd, 'example.sh'), 0o755)
  f.put('test/fixtures/data.mjs', 'export const x=1;')
  f.put('test/fixtures/raw.html', 'keep  bytes')
  f.git('add', 'example.sh', 'test/fixtures')
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--check').status,
    1,
  )
  assert.equal(f.read('example.sh'), script)
  assert.equal(f.run('sh', 'scripts/install-hooks.sh').status, 0)
  assert.match(f.run('git', 'commit', '-m', 'fix').stderr, /re-stage/)
  assert.equal(f.git('show', ':example.sh'), script)
  assert.match(f.read('example.sh'), /\n  touch unexpected\n/)
  assert.equal(f.read('test/fixtures/data.mjs'), 'export const x = 1\n')
  assert.equal(f.read('test/fixtures/raw.html'), 'keep  bytes')
  assert.equal(f.run('test', '-x', 'example.sh').status, 0)
  assert.equal(f.run('test', '-e', 'unexpected').status, 1)
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--check').status,
    0,
  )
  f.put('example.sh', 'if then')
  assert.equal(
    f.run(process.execPath, 'scripts/style.mjs', '--write').status,
    1,
  )
  assert.equal(f.read('example.sh'), 'if then')
})

test('FMT-2 validate Make indentation without evaluating recipes or expansions', async () => {
  await assert.rejects(formatSource('all:\necho hello\n', 'Makefile'), /tab/)
  const source = 'all:\n\t@echo $(shell false)\n'
  assert.equal(await formatSource(source, 'Makefile'), source)
  await assert.rejects(
    formatSource(source.replaceAll('\t', ''), 'Makefile'),
    /tab/,
  )
  await assert.rejects(
    formatSource(source.replaceAll('\t', '    '), 'Makefile'),
    /tab/,
  )
})

test('FMT-3 report exclusions and reject unknown paths before writing', (t) => {
  const f = sandbox(t)
  f.put('new.xyz', 'keep')
  f.put('example.js', 'const x=1;')
  f.put('Makefile', 'all:\n\t@true\n')
  f.put('test/fixtures/raw.html', 'keep')
  f.git('add', 'new.xyz', 'example.js', 'Makefile', 'test/fixtures/raw.html')
  const report = f.run(process.execPath, 'scripts/style.mjs', '--report')
  assert.equal(report.status, 1)
  for (const entry of [
    'unclassified "new.xyz"',
    'formatted "example.js"',
    'validated "Makefile"',
    'excluded "test/fixtures/raw.html"',
  ])
    assert.ok(report.stdout.includes(entry))
  for (const mode of ['--check', '--staged', '--write'])
    assert.match(
      f.run(process.execPath, 'scripts/style.mjs', mode).stderr,
      /unclassified/,
    )
  assert.equal(f.read('example.js'), 'const x=1;')
})
