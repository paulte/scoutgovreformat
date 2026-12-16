import assert from 'node:assert/strict'
import test from 'node:test'
import { selectCandidate } from '../scripts/check-dev-release.mjs'

const repo = 'paulte/scoutgovreformat'
const main = 'a'.repeat(40)
const head = 'b'.repeat(40)
const context = { repo, main, runId: '81' }

function fixture() {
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
      '/actions/runs/81': run,
      '/pulls/13': pr,
      '/pulls/13/files?per_page=100': files,
      '/actions/runs/81/attempts/2/jobs?per_page=100': jobs,
      '/actions/runs/81/artifacts?per_page=100': artifacts,
    }
    assert.ok(Object.hasOwn(map, path), path)
    return map[path]
  }
  return { run, pr, files, jobs, artifacts, get }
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
