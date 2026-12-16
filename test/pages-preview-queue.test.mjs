import assert from 'node:assert/strict'
import test from 'node:test'
import {
  approvalExpired,
  reviewQueue,
} from '../scripts/prune-pages-preview-queue.mjs'

const repo = 'paulte/scoutgovreformat'
const same = { full_name: repo }
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const other = 'c'.repeat(40)
const now = Date.parse('2026-12-16T17:00:00Z')

function fixtures({
  state = 'open',
  current = head,
  branch = base,
  liveMain = base,
  age = 2,
  association = true,
  proof = true,
  lateStatus = 'waiting',
  title = 'PR preview source 100',
} = {}) {
  const run = {
    id: 200,
    path: '.github/workflows/pages-dev.yml',
    status: 'waiting',
    event: 'workflow_run',
    repository: same,
    head_repository: same,
    head_branch: 'main',
    head_sha: base,
    display_title: title,
    created_at: new Date(now - age * 60 * 60 * 1000).toISOString(),
  }
  const refs = {
    '/branches/main': { commit: { sha: liveMain } },
    '/actions/workflows/pages-dev.yml/runs?status=waiting&per_page=100': {
      total_count: 1,
      workflow_runs: [run],
    },
    '/actions/runs/100': {
      id: 100,
      path: '.github/workflows/release.yml',
      event: 'pull_request',
      conclusion: 'success',
      status: 'completed',
      repository: same,
      head_repository: same,
      head_sha: head,
      run_attempt: 1,
      pull_requests: association
        ? [
            {
              number: 79,
              head: { sha: head },
              base: { ref: 'main', sha: base },
            },
          ]
        : [],
    },
    '/actions/runs/100/artifacts?per_page=100': {
      total_count: proof ? 1 : 0,
      artifacts: proof ? [{ name: 'pages-pr-79-' + head + '-1' }] : [],
    },
    '/pulls/79': {
      number: 79,
      state,
      head: { repo: same, sha: current },
      base: { repo: same, ref: 'main', sha: branch },
    },
  }
  let runsRead = 0
  const cancelled = []
  return {
    cancelled,
    io: {
      get: async (path) => {
        if (path === '/actions/runs/200')
          return { ...run, status: runsRead++ ? lateStatus : 'waiting' }
        assert.ok(refs[path], path)
        return refs[path]
      },
      cancel: async (runId) => cancelled.push(runId),
    },
  }
}

test('preserves current approvals before the 48-hour boundary', async () => {
  const { io, cancelled } = fixtures({ age: 47.99 })
  assert.deepEqual(await reviewQueue({ repo, now, apply: true }, io), [])
  assert.deepEqual(cancelled, [])
})

test('at 48 hours, reports first and cancels only in apply mode', async () => {
  const { io, cancelled } = fixtures({ age: 48 })
  const result = await reviewQueue({ repo, now }, io)
  assert.equal(result[0].reason, '48-hour review window expired')
  assert.deepEqual(cancelled, [])
  const apply = fixtures({ age: 48 })
  await reviewQueue({ repo, now, apply: true }, apply.io)
  assert.deepEqual(apply.cancelled, [200])
})

test('treats closed, new head and changed base requests as obsolete', async () => {
  for (const [setup, reason] of [
    [{ state: 'closed', association: false }, 'closed PR'],
    [{ current: other }, 'superseded head'],
    [{ branch: other }, 'superseded base'],
    [{ liveMain: other }, 'superseded base'],
  ]) {
    const { io, cancelled } = fixtures(setup)
    const result = await reviewQueue({ repo, now, apply: true }, io)
    assert.equal(result[0].reason, reason)
    assert.deepEqual(cancelled, [200])
  }
})

test('does not cancel ambiguous or no-longer-waiting runs', async () => {
  for (const setup of [
    { state: 'closed', proof: false },
    { state: 'closed', title: 'Publish reviewed PR preview' },
    { state: 'closed', lateStatus: 'in_progress' },
    { age: 49, association: false },
  ]) {
    const { io, cancelled } = fixtures(setup)
    assert.deepEqual(await reviewQueue({ repo, now, apply: true }, io), [])
    assert.deepEqual(cancelled, [])
  }
})

test('publish guard rejects missing or expired freshness evidence', () => {
  assert.equal(approvalExpired(undefined, now), true)
  assert.equal(approvalExpired('2026-12-14T17:00:00Z', now), true)
  assert.equal(approvalExpired('2026-12-14T17:00:01Z', now), false)
})
