import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  readFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'scout-make-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  for (const file of ['Makefile', '.nvmrc']) copyFileSync(file, join(cwd, file))
  const run = (...args) =>
    spawnSync('make', ['--no-print-directory', ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, MAKEFLAGS: '', MFLAGS: '', PORT: undefined },
    })
  return { cwd, run }
}

test('MAKE-1/2/4 delegate to the shared commands and build before preview', (t) => {
  const { cwd, run } = fixture(t)
  assert.match(run().stdout, /make test/)
  const version = readFileSync(join(cwd, '.nvmrc'), 'utf8').trim()
  for (const bin of ['npm', 'python3']) {
    writeFileSync(join(cwd, bin), '#!/bin/sh\necho ' + bin + ' "$@"\n', {
      mode: 0o755,
    })
  }
  writeFileSync(join(cwd, 'node'), '#!/bin/sh\necho v0.0.0\n', { mode: 0o755 })
  const result = run(
    'setup',
    'test',
    'format',
    'format-check',
    'format-report',
    'hooks',
    'prepare-pr',
    'verify',
    'dev',
    'PORT=8182',
    'PATH=' + cwd + ':' + process.env.PATH,
  )
  assert.equal(result.status, 0, result.stderr)
  const prefix = 'npm exec --yes --package=node@' + version + ' -- '
  const calls = result.stdout
    .split('\n')
    .filter((line) => line.startsWith(prefix))
  assert.deepEqual(
    calls.map((line) => line.slice(prefix.length)),
    [
      'npm ci --ignore-scripts',
      'npm run setup',
      'npm test',
      'npm run format:fix',
      'npm run format:check',
      'npm run format:report',
      'npm run hooks:install',
      'npm ci --ignore-scripts',
      'npm run format:fix',
      'npm run format:check',
      'sh scripts/verify-clean.sh',
      'node build.mjs',
    ],
  )
  assert.ok(
    result.stdout.endsWith(
      'python3 -m http.server 8182 --bind 127.0.0.1 --directory site\n',
    ),
  )
})

test('MAKE-1/2 use matching Node directly and preview on the default port', (t) => {
  const { cwd, run } = fixture(t)
  const version = readFileSync(join(cwd, '.nvmrc'), 'utf8').trim()
  writeFileSync(
    join(cwd, 'node'),
    `#!/bin/sh
if [ "$1" = -v ]; then echo v${version}; else echo node "$@"; fi
`,
    { mode: 0o755 },
  )
  writeFileSync(join(cwd, 'npm'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  writeFileSync(join(cwd, 'python3'), '#!/bin/sh\necho python3 "$@"\n', {
    mode: 0o755,
  })
  const result = run('-s', 'dev', 'PATH=' + cwd + ':' + process.env.PATH)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(
    result.stdout,
    'node build.mjs\npython3 -m http.server 8181 --bind 127.0.0.1 --directory site\n',
  )
})

test('REF-4 focused timeline runs after build and propagates a failed check', (t) => {
  const { cwd, run } = fixture(t)
  const version = readFileSync(join(cwd, '.nvmrc'), 'utf8').trim()
  writeFileSync(
    join(cwd, 'node'),
    `#!/bin/sh
if [ "$1" = -v ]; then echo v${version}; exit; fi
echo "$@"
if [ "$1" = scripts/browser.mjs ] && [ -f fail ]; then
  echo 'REF-4 failed' >&2
  exit 1
fi
`,
    { mode: 0o755 },
  )
  const args = ['-s', 'test-timeline', 'PATH=' + cwd + ':' + process.env.PATH]
  const ok = run(...args)
  assert.equal(ok.status, 0, ok.stderr)
  assert.equal(ok.stdout, 'build.mjs\nscripts/browser.mjs --timeline-journey\n')
  writeFileSync(join(cwd, 'fail'), '')
  const failed = run(...args)
  assert.notEqual(failed.status, 0)
  assert.match(failed.stderr, /REF-4 failed/)
})

test('MAKE-1 propagate a failing test command without running the suite recursively', (t) => {
  const { cwd, run } = fixture(t)
  writeFileSync(join(cwd, 'npm'), '#!/bin/sh\necho failed-test >&2\nexit 1\n', {
    mode: 0o755,
  })
  const result = run('test', 'PATH=' + cwd + ':' + process.env.PATH)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /failed-test/)
})

test('MAKE-3 clean only generated preview files and refuse linked directories', (t) => {
  const { cwd, run } = fixture(t)
  for (const dir of ['site', 'dist', 'node_modules']) mkdirSync(join(cwd, dir))
  const keep = [
    'site/app.mjs',
    'site/index.html',
    'dist/offline.html',
    'node_modules/tool',
  ]
  const remove = ['site/app.bundle.mjs']
  for (const file of [...keep, ...remove])
    writeFileSync(join(cwd, file), 'fixture')
  for (let i = 0; i < 2; i++) assert.equal(run('clean').status, 0)
  for (const file of keep) assert.ok(existsSync(join(cwd, file)))
  for (const file of remove) assert.ok(!existsSync(join(cwd, file)))
  rmSync(join(cwd, 'site'), { recursive: true })
  symlinkSync('dist', join(cwd, 'site'))
  assert.notEqual(run('clean').status, 0)
  assert.ok(existsSync(join(cwd, 'dist/offline.html')))
})
