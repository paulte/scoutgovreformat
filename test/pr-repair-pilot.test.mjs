import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  awaitRepairedHead,
  branch,
  file,
  pilotEligible,
  repo,
} from '../scripts/pr-repair-pilot.mjs'
import { gitBlobSHA } from '../scripts/pr-repair-plan.mjs'

const head = 'a'.repeat(40)
const main = 'b'.repeat(40)

function fixture() {
  return {
    pr: {
      number: 70,
      state: 'open',
      draft: false,
      user: { login: 'paulte' },
      base: { ref: 'main', sha: main, repo: { full_name: repo } },
      head: { ref: branch, sha: head, repo: { full_name: repo, fork: false } },
      changed_files: 1,
    },
    files: [{ filename: file, status: 'added', sha: 'c'.repeat(40) }],
    head,
    main,
    refHead: head,
    mergeBase: main,
  }
}

test('pilot permits exactly its single disposable owner PR and file', () => {
  assert.equal(pilotEligible(fixture()), true)
  for (const mutate of [
    (x) => {
      x.pr.number = 71
    },
    (x) => {
      x.pr.draft = true
    },
    (x) => {
      x.pr.state = 'closed'
    },
    (x) => {
      x.pr.user.login = 'contributor'
    },
    (x) => {
      x.pr.head.repo.fork = true
    },
    (x) => {
      x.pr.head.repo.full_name = 'contributor/fork'
    },
    (x) => {
      x.pr.head.ref = 'main'
    },
    (x) => {
      x.pr.base.sha = head
    },
    (x) => {
      x.refHead = main
    },
    (x) => {
      x.mergeBase = head
    },
    (x) => {
      x.files.push(x.files[0])
    },
    (x) => {
      x.files[0].filename = '.github/workflows/release.yml'
    },
    (x) => {
      x.files[0].status = 'renamed'
    },
  ]) {
    const input = fixture()
    mutate(input)
    assert.equal(pilotEligible(input), false)
  }
})

const repaired = 'd'.repeat(40)
const advanced = 'e'.repeat(40)
const beforeBlob = '5e634a2396a38c864a040e7ea0908d65b9be8d65'
const fixed =
  '# Formatter webhook pilot\n\n- Disposable trigger test after enabling the subscription.\n- Not for merge.\n'
const afterBlob = gitBlobSHA(fixed)

function handoff(overrides = {}) {
  const calls = []
  const sleeps = []
  const setup = {
    ...overrides,
  }
  const go = () =>
    awaitRepairedHead({
      prior: head,
      repaired,
      policy: main,
      sleep: async (time) => {
        sleeps.push(time)
      },
      read: async (path) => {
        calls.push(path)
        const attempt = sleeps.length
        switch (path) {
          case '/pulls/70': {
            const { pr } = fixture()
            pr.head.sha = setup.prHead?.(attempt) ?? repaired
            setup.editPR?.(pr)
            return pr
          }
          case '/pulls/70/files?per_page=2': {
            const entry = {
              filename: setup.path ?? file,
              status: 'added',
              sha: setup.fileBlob?.(attempt) ?? afterBlob,
            }
            return [entry]
          }
          case '/git/ref/heads/main':
            return { object: { sha: setup.main ?? main } }
          case '/git/ref/heads/' + branch:
            return {
              object: {
                sha:
                  setup.refHead?.(
                    attempt,
                    calls.filter((entry) => entry === path).length,
                  ) ?? repaired,
              },
            }
          case '/compare/' + main + '...' + repaired + '?per_page=1':
            return { merge_base_commit: { sha: setup.mergeBase ?? main } }
          case '/git/commits/' + repaired:
            return {
              sha: repaired,
              tree: { sha: 'root-tree' },
              parents: [{ sha: setup.parent ?? head }],
            }
          case '/git/trees/root-tree':
            return { tree: [{ path: 'docs', type: 'tree', sha: 'docs-tree' }] }
          case '/git/trees/docs-tree':
            return {
              tree: [
                {
                  path: 'format-webhook-pilot.md',
                  type: 'blob',
                  mode: '100644',
                  sha: afterBlob,
                },
              ],
            }
          case '/git/blobs/' + afterBlob:
            return {
              encoding: 'base64',
              size: Buffer.byteLength(fixed),
              content: Buffer.from(fixed).toString('base64'),
            }
          default:
            assert.fail('Unexpected GitHub request: ' + path)
        }
      },
    })
  return { calls, sleeps, go }
}

test('repair handoff waits for known old views, then verifies the exact new commit', async () => {
  const h = handoff({
    prHead: (attempt) => (attempt < 1 ? head : repaired),
    refHead: (attempt) => (attempt < 1 ? head : repaired),
    fileBlob: (attempt) => (attempt < 2 ? beforeBlob : afterBlob),
  })
  await h.go()
  assert.deepEqual(h.sleeps, [1000, 2000])
  assert.equal(
    h.calls.filter((x) => x === '/git/commits/' + repaired).length,
    1,
  )
  assert.deepEqual(h.calls.slice(-2), [
    '/git/ref/heads/main',
    '/git/ref/heads/' + branch,
  ])
})

test('repair handoff stops immediately on a third SHA or scope drift', async () => {
  for (const override of [
    { refHead: () => advanced },
    { prHead: () => advanced },
    { main: advanced },
    { mergeBase: advanced },
    { fileBlob: () => advanced },
    { path: '.github/workflows/release.yml' },
    { editPR: (pr) => (pr.state = 'closed') },
  ]) {
    const h = handoff(override)
    await assert.rejects(h.go(), /scope, policy or head changed; no dispatch/)
    assert.deepEqual(h.sleeps, [])
    assert.equal(h.calls.includes('/git/commits/' + repaired), false)
  }
})

test('repair handoff refuses an actual advance during propagation or final reads', async () => {
  const duringDelay = handoff({
    prHead: () => head,
    refHead: (attempt) => (attempt ? advanced : repaired),
  })
  await assert.rejects(duringDelay.go(), /head changed; no dispatch/)
  assert.deepEqual(duringDelay.sleeps, [1000])

  const duringProof = handoff({
    refHead: (_attempt, readCount) => (readCount === 1 ? repaired : advanced),
  })
  await assert.rejects(duringProof.go(), /branch moved before dispatch/)
  assert.deepEqual(duringProof.sleeps, [])
})

test('repair handoff times out or rejects the wrong immutable parent', async () => {
  const stale = handoff({ fileBlob: () => beforeBlob })
  await assert.rejects(stale.go(), /did not confirm the repaired head in time/)
  assert.deepEqual(stale.sleeps, [1000, 2000, 4000, 8000])
  assert.equal(stale.calls.includes('/git/commits/' + repaired), false)

  const wrongParent = handoff({ parent: advanced })
  await assert.rejects(wrongParent.go(), /commit or blob does not match/)
  assert.deepEqual(wrongParent.sleeps, [])
})

test('App writer is opted in, narrowly permissioned and relies on ordinary PR verification', async () => {
  const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')
  const [workflow, verify, script] = await Promise.all([
    read('../.github/workflows/pr-format-pilot.yml'),
    read('../.github/workflows/release.yml'),
    read('../scripts/pr-repair-pilot.mjs'),
  ])
  const [plan, publish] = workflow.split(/^  publish:/m)
  assert.match(plan, /contents: read/)
  assert.doesNotMatch(plan, /contents: write|actions: write/)
  assert.match(publish, /needs: plan/)
  assert.doesNotMatch(publish, /npm ci|download-artifact|pull_request_target/)
  assert.match(plan, /FORMAT_APP_PILOT_ENABLED/)
  assert.match(publish, /permission-contents: write/)
  assert.match(publish, /permission-pull-requests: read/)
  assert.doesNotMatch(publish, /actions: write|^      contents: write/m)
  assert.doesNotMatch(script, /dispatches/)
  assert.match(script, /expectedHeadOid: prior/)
  assert.equal(
    verify.match(/test "\$GITHUB_SHA" = "\$EXPECTED_HEAD"/g)?.length,
    1,
  )
  const stable = verify.split(/^  stable-dev-candidate:/m)[1]
  assert.ok(stable)
  assert.match(stable, /github\.event_name == 'push'/)
  assert.doesNotMatch(stable, /workflow_dispatch|pull_request/)
  assert.match(verify, /workflow_dispatch' && inputs\.repair_head != ''/)
})
