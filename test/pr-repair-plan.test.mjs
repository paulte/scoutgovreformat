import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { gitBlobSHA, planPRRepair } from '../scripts/pr-repair-plan.mjs'

const head = '1'.repeat(40)
const main = '2'.repeat(40)
const name = 'paulte/scoutgovreformat'
const source = (path, content = 'const value=1', extra = {}) => ({
  path,
  content,
  mode: '100644',
  blob: gitBlobSHA(content),
  status: 'modified',
  ...extra,
})
function input(files, prChanges = {}) {
  return {
    pr: {
      state: 'open',
      draft: false,
      number: 99,
      user: { login: 'paulte' },
      base: { ref: 'main', sha: main, repo: { full_name: name } },
      head: {
        ref: 'fix/scout-sample',
        sha: head,
        repo: { full_name: name, fork: false },
      },
      changed_files: files.length,
      ...prChanges,
    },
    eventHead: head,
    mainHead: main,
    files,
  }
}
const format = async (text) =>
  text.replace(/ *= */g, ' = ').replace(/\n?$/, '\n')
const deniedFormatter = async () => {
  throw Error('must not run')
}

test('REPAIR-1 only an open owner PR on the exact same-repo head is eligible', async () => {
  const baseline = input([source('site/sample.mjs')])
  for (const doc of [
    { ...baseline, eventHead: main },
    { ...baseline, mainHead: head },
    input(baseline.files, { state: 'closed' }),
    input(baseline.files, { draft: true }),
    input(baseline.files, { user: { login: 'someone-else' } }),
    input(baseline.files, { base: { ...baseline.pr.base, ref: 'staging' } }),
    input(baseline.files, { head: { ...baseline.pr.head, ref: 'main' } }),
    input(baseline.files, {
      head: {
        ...baseline.pr.head,
        repo: { full_name: 'fork/scoutgovreformat', fork: true },
      },
    }),
  ])
    assert.equal((await planPRRepair(doc, deniedFormatter)).status, 'skip')
})

test('REPAIR-2 plans only allowed regular blobs and is a no-op after repair', async () => {
  const valid = source('site/sample.mjs')
  const repaired = await planPRRepair(
    input([
      valid,
      source('test/fixtures/sample.html'),
      source('site/index.html'),
    ]),
    format,
  )
  assert.deepEqual(repaired, {
    status: 'repair',
    pullRequest: 99,
    branch: 'fix/scout-sample',
    expectedHead: head,
    expectedMain: main,
    edits: [
      {
        path: valid.path,
        mode: '100644',
        beforeBlob: valid.blob,
        content: 'const value = 1\n',
      },
    ],
  })
  assert.deepEqual(
    await planPRRepair(
      input([source(valid.path, repaired.edits[0].content)]),
      format,
    ),
    {
      status: 'clean',
    },
  )
})

test('REPAIR-3 controls, malformed envelopes and unsafe formatter output fail closed', async () => {
  const valid = source('site/sample.mjs')
  for (const doc of [
    input([valid, source('scripts/style.mjs')]),
    input([
      source('docs/moved.md', 'sample', {
        status: 'renamed',
        previousPath: 'scripts/old.mjs',
      }),
    ]),
    input([source('site/../sample.mjs')]),
    input([valid, valid]),
    input([valid], { changed_files: 2 }),
    input([source(valid.path, 'oops', { mode: '120000' })]),
    input([source(valid.path, 'oops', { blob: main })]),
    input([source(valid.path, '\uD800')]),
    input([source(valid.path, 'x'.repeat(193 * 1024))]),
  ]) {
    const plan = await planPRRepair(doc, format)
    assert.equal(plan.status, 'blocked')
    assert.equal(plan.edits, undefined)
  }
  assert.equal(
    (await planPRRepair(input([valid]), deniedFormatter)).status,
    'blocked',
  )
  assert.equal(
    (await planPRRepair(input([valid]), async (value) => value + '!')).status,
    'blocked',
  )
})

test('REPAIR-1/3 CLI refuses stale and malformed inputs without loading a formatter', () => {
  const path = fileURLToPath(
    new URL('../scripts/pr-repair-plan.mjs', import.meta.url),
  )
  const stale = { ...input([source('site/sample.mjs')]), eventHead: main }
  const batch = [JSON.stringify(stale), '{']
  batch.forEach((data, index) => {
    const run = spawnSync(process.execPath, [path], {
      input: data,
      encoding: 'utf8',
    })
    assert.equal(run.status, index)
    assert.equal(run.stderr, '')
    assert.equal(JSON.parse(run.stdout).status, index ? 'blocked' : 'skip')
  })
})

test('REPAIR-2 CLI uses the pinned formatter to plan exact source bytes without writing', () => {
  const path = fileURLToPath(
    new URL('../scripts/pr-repair-plan.mjs', import.meta.url),
  )
  const file = source('site/example.mjs')
  const run = spawnSync(process.execPath, [path], {
    input: JSON.stringify(input([file])),
    encoding: 'utf8',
  })
  assert.equal(run.status, 0)
  assert.equal(run.stderr, '')
  const result = JSON.parse(run.stdout)
  assert.equal(result.status, 'repair')
  assert.equal(result.edits[0].content, 'const value = 1\n')
  assert.equal(result.edits[0].beforeBlob, file.blob)
})
