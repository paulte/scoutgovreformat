import assert from 'node:assert/strict'
import test from 'node:test'
import { selectCandidate } from '../scripts/check-dev-release.mjs'

const repo = 'paulte/scoutgovreformat'
const main = 'a'.repeat(40)
const head = 'b'.repeat(40)
const context = { repo, main, runId: '81' }

function fixture() {
  const environment = {
    name: 'pages-dev',
    can_admins_bypass: false,
    protection_rules: [{ type: 'required_reviewers', reviewers: [{}] }],
    deployment_branch_policy: {
      protected_branches: false,
      custom_branch_policies: true,
    },
  }
  const policy = {
    total_count: 1,
    branch_policies: [{ name: 'main', type: 'branch' }],
  }
  const repository = { full_name: repo }
  const branch = { ref: 'main', sha: main, repo: repository }
  const feature = { ref: 'example', sha: head, repo: repository }
  const run = {
    id: 81,
    path: '.github/workflows/release.yml',
    status: 'completed',
    conclusion: 'success',
    event: 'pull_request',
    pull_requests: [{ number: 13, head: { ...feature }, base: { ...branch } }],
    run_attempt: 2,
    head_sha: head,
    head_repository: repository,
    repository,
  }
  const pr = { number: 13, state: 'open', head: feature, base: branch }
  const jobs = {
    total_count: 2,
    jobs: [
      { name: 'verify', conclusion: 'success' },
      { name: 'candidate', conclusion: 'success' },
    ],
  }
  const files = [{ filename: 'site/style.css' }]
  const artifacts = {
    total_count: 1,
    artifacts: [
      {
        name: 'pages-pr-13-' + head + '-2',
        expired: false,
        id: 765,
        digest: 'sha256:' + 'c'.repeat(64),
      },
    ],
  }
  const get = async (path) => {
    const map = {
      '/environments/pages-dev': environment,
      '/environments/pages-dev/deployment-branch-policies?per_page=100': policy,
      '/actions/runs/81': run,
      '/pulls/13': pr,
      '/pulls/13/files?per_page=100': files,
      '/actions/runs/81/attempts/2/jobs?per_page=100': jobs,
      '/actions/runs/81/artifacts?per_page=100': artifacts,
    }
    assert.ok(Object.hasOwn(map, path), path)
    return map[path]
  }
  return { environment, policy, run, pr, files, jobs, artifacts, get }
}

test('DEV-PAGES-1 bound to exact successful run attempt, open PR and immutable candidate', async () => {
  const { get } = fixture()
  assert.deepEqual(await selectCandidate(context, get), {
    artifact: '765',
    pr: '13',
    source: head,
  })
})

test('DEV-PAGES-2 rejects fork, stale head/base, workflow edits, unverified attempt or substituted artifact', async () => {
  for (const mutate of [
    (f) => {
      f.environment.protection_rules = []
    },
    (f) => {
      f.environment.can_admins_bypass = true
    },
    (f) => {
      f.policy.branch_policies[0].name = '*'
    },

    (f) => {
      f.run.head_repository = { full_name: 'fork/scoutgovreformat' }
    },
    (f) => {
      f.run.event = 'push'
    },
    (f) => {
      f.run.conclusion = 'failure'
    },
    (f) => {
      f.run.pull_requests.push(f.run.pull_requests[0])
    },
    (f) => {
      f.pr.head.sha = 'e'.repeat(40)
    },
    (f) => {
      f.pr.base.sha = 'd'.repeat(40)
    },
    (f) => {
      f.pr.state = 'closed'
    },
    (f) => {
      f.files[0].filename = '.github/workflows/release.yml'
    },
    (f) => {
      f.files[0].previous_filename = '.github/workflows/release.yml'
    },
    (f) => {
      f.jobs.jobs[0].conclusion = 'skipped'
    },
    (f) => {
      f.artifacts.artifacts[0].name += '-changed'
    },
    (f) => {
      f.artifacts.artifacts[0].expired = true
    },
    (f) => {
      f.artifacts.artifacts[0].digest = ''
    },
    (f) => {
      f.artifacts.artifacts.push(f.artifacts.artifacts[0])
    },
  ]) {
    const f = fixture()
    mutate(f)
    await assert.rejects(() => selectCandidate(context, f.get))
  }
})

test('DEV-PAGES-3 missing PR metadata fails closed with recovery guidance', async () => {
  const f = fixture()
  f.run.pull_requests = []
  await assert.rejects(
    () => selectCandidate(context, f.get),
    /Keep the PR open through the hosted checks/,
  )
})

test('PREVIEW-5 exact closed PR is an inspection no-op even if GitHub removed the association', async () => {
  for (const dropAssociation of [false, true]) {
    const f = fixture()
    if (dropAssociation) f.run.pull_requests = []
    f.pr.state = 'closed'
    f.pr.base.sha = 'e'.repeat(40)
    const calls = []
    const get = async (path) => {
      calls.push(path)
      return f.get(path)
    }
    assert.deepEqual(
      await selectCandidate({ ...context, allowClosedSkip: true }, get),
      { closed: '13' },
    )
    assert.deepEqual(calls, [
      '/actions/runs/81',
      ...(dropAssociation ? ['/actions/runs/81/artifacts?per_page=100'] : []),
      '/pulls/13',
    ])
    await assert.rejects(() => selectCandidate(context, f.get))
  }
})

test('PREVIEW-5 artifact association never authorizes or excuses publication for an open or unproven PR', async () => {
  for (const mutate of [
    (f) => {
      f.pr.state = 'open'
    },
    (f) => {
      f.pr.head.sha = 'e'.repeat(40)
    },
    (f) => {
      f.pr.head.repo = { full_name: 'fork/scoutgovreformat' }
    },
    (f) => {
      f.artifacts.artifacts[0].digest = ''
    },
    (f) => {
      f.artifacts.artifacts[0].name += '-other-attempt'
    },
    (f) => {
      f.artifacts.total_count = 2
    },
    (f) => {
      f.artifacts.artifacts.push({ ...f.artifacts.artifacts[0], id: 766 })
      f.artifacts.total_count++
    },
  ]) {
    const f = fixture()
    f.run.pull_requests = []
    f.pr.state = 'closed'
    mutate(f)
    await assert.rejects(
      () => selectCandidate({ ...context, allowClosedSkip: true }, f.get),
      /does not identify exactly one PR/,
    )
  }
})
