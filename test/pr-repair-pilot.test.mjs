import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  branch,
  file,
  pilotEligible,
  repo,
} from '../scripts/pr-repair-pilot.mjs'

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

test('write job is separate and dispatch runs both OS checks but never preview', async () => {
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
  assert.match(script, /expectedHeadOid: prior/)
  assert.equal(
    verify.match(/test "\$GITHUB_SHA" = "\$EXPECTED_HEAD"/g)?.length,
    2,
  )
  assert.match(verify, /head\.ref != 'test\/scout-format-webhook-proof'/)
  assert.match(verify, /workflow_dispatch' && inputs\.repair_head != ''/)
})
