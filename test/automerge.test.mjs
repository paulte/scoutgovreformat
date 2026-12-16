import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const text = readFileSync('.github/workflows/automerge.yml', 'utf8')
const body = text
  .split('          script: |\n')[1]
  .split('\n      - name:')[0]
  .split('\n')
  .map((line) => line.slice(12))
  .join('\n')
const gate = new (Object.getPrototypeOf(async function () {}).constructor)(
  'github',
  'context',
  'core',
  body,
)
const sha = 'a'.repeat(40)
const base = 'b'.repeat(40)

async function verify(fault) {
  const result = {}
  const ref = { ref: 'main', sha: base, repo: { id: 10 } }
  const head = { ref: 'renovate/update', sha, repo: { id: 10 } }
  const record = { number: 7, base: ref, head }
  const pr = {
    ...record,
    state: 'open',
    draft: false,
    user: { login: 'renovate[bot]', id: 100 },
    mergeable_state: 'clean',
    changed_files: 1,
    labels: [{ name: 'automerge' }],
  }
  const run = {
    id: 14,
    run_number: 20,
    run_attempt: 1,
    head_sha: sha,
    head_branch: head.ref,
    head_repository: { id: 10 },
    status: 'completed',
    conclusion: 'success',
    pull_requests: [record],
  }
  const validRules = [
    { type: 'pull_request' },
    {
      type: 'required_status_checks',
      parameters: {
        strict_required_status_checks_policy: true,
        required_status_checks: ['verify', 'verify-macos'].map((context) => ({
          context,
          integration_id: 15368,
        })),
      },
    },
  ]
  const event = {
    ...run,
    event: 'pull_request',
    path: '.github/workflows/release.yml',
  }
  const context = {
    eventName: 'workflow_run',
    ref: 'refs/heads/main',
    repo: { owner: 'sandbox', repo: 'sandbox' },
    payload: { repository: { id: 10, owner: { id: 42 } }, workflow_run: event },
  }
  const job = {
    name: 'verify',
    status: 'completed',
    conclusion: 'success',
    head_sha: sha,
  }
  const mac = { ...job, name: 'verify-macos' }
  if (fault === 'mac-skipped') mac.conclusion = 'skipped'
  if (fault === 'mac-failed') mac.conclusion = 'failure'
  if (fault === 'mac-queued') mac.status = 'queued'
  if (fault === 'mac-stale') mac.head_sha = base
  const checks =
    fault === 'mac-missing'
      ? [job]
      : fault === 'mac-duplicate'
        ? [job, mac, mac]
        : [job, mac]
  if (fault === 'mac-rule-missing')
    validRules[1].parameters.required_status_checks.pop()
  if (fault === 'mac-rule-wrong-source')
    validRules[1].parameters.required_status_checks[1].integration_id = 1
  const approved = {
    user: { id: 42, type: 'User' },
    state: 'APPROVED',
    commit_id: sha,
  }
  let reviews = [approved]
  if (fault === 'missing-review') reviews = []
  if (fault === 'outsider-review')
    reviews = [{ ...approved, user: { id: 44, type: 'User' } }]
  if (fault === 'bot-review')
    reviews = [{ ...approved, user: { id: 42, type: 'Bot' } }]
  if (fault === 'self-review') pr.user.id = 42
  if (fault === 'stale-review')
    reviews = [{ ...approved, commit_id: 'c'.repeat(40) }]
  if (fault === 'dismissed-review')
    reviews.push({ ...approved, state: 'DISMISSED' })
  if (fault === 'changed-review')
    reviews.push({ ...approved, state: 'CHANGES_REQUESTED' })
  if (fault === 'comment-after-approval')
    reviews.push({ ...approved, state: 'COMMENTED' })
  let reviewReads = 0
  let calls = 0
  const data = (value) => ({ data: value })
  if (fault === 'foreign') pr.user.login = 'unrelated'
  if (fault === 'fork') pr.head = { ...head, repo: { id: 11 } }
  if (fault === 'draft') pr.draft = true
  if (fault === 'opt-out') pr.labels.push({ name: 'no-automerge' })
  if (fault === 'unlabelled') pr.labels = []
  if (fault === 'stale-event') event.head_sha = 'c'.repeat(40)
  if (fault === 'failed-run') run.conclusion = 'failure'
  if (fault === 'wrong-base')
    run.pull_requests = [{ ...record, base: { ...ref, sha: 'c'.repeat(40) } }]
  if (fault === 'skipped-job') job.conclusion = 'skipped'
  if (fault === 'ambiguous')
    event.pull_requests = [record, { ...record, number: 8 }]
  if (
    [
      'manual',
      'manual-other-branch',
      'manual-bad-number',
      'manual-no-review',
    ].includes(fault)
  ) {
    delete context.payload.workflow_run
    context.eventName = 'workflow_dispatch'
    context.payload.inputs = {
      pr_number: fault === 'manual-bad-number' ? '7.0' : '7',
    }
    if (fault === 'manual-other-branch') context.ref = 'refs/heads/other'
    if (fault === 'manual-no-review') reviews = []
  }
  const github = {
    request: async () => data(fault === 'unprotected' ? [] : validRules),
    rest: {
      pulls: {
        get: async () =>
          data(
            ++calls > 1 && fault === 'changed-head'
              ? { ...pr, head: { ...head, sha: 'c'.repeat(40) } }
              : pr,
          ),
        listReviews: async () =>
          data(++reviewReads === 2 && fault === 'review-race' ? [] : reviews),
        merge: async ({
          sha: expected,
          pull_number: number,
          merge_method: method,
        }) => {
          result.attempt = expected
          assert.equal(number, 7)
          assert.equal(method, 'squash')
          if (fault === 'merge-race') throw new Error('Head changed at merge')
          return data({ merged: true })
        },
      },
      repos: {
        getBranch: async () => data({ commit: { sha: base } }),
        compareCommitsWithBasehead: async ({ basehead }) => {
          assert.equal(basehead, base + '...' + sha)
          return data({
            merge_base_commit: { sha: fault === 'behind-base' ? sha : base },
            files: [
              {
                status: 'modified',
                filename:
                  {
                    'workflow-change': '.github/workflows/release.yml',
                    'test-change': 'test/automerge.test.mjs',
                    'parser-change': 'site/parser.js',
                  }[fault] ?? 'package-lock.json',
              },
            ],
          })
        },
      },
      actions: {
        listWorkflowRuns: async () =>
          data({ total_count: 1, workflow_runs: [run] }),
        listJobsForWorkflowRunAttempt: async () =>
          data({ total_count: checks.length, jobs: checks }),
      },
    },
  }
  await gate(github, context, {
    setFailed: (msg) => {
      assert.fail(msg)
    },
    notice: (msg) => {
      result.reason = msg
    },
  })
  return result
}

for (const allowed of ['verified-run', 'manual', 'comment-after-approval']) {
  test('AUTO-2 allows ' + allowed + ' for the exact eligible PR', async () => {
    assert.equal((await verify(allowed)).attempt, sha)
  })
}
for (const blocked of [
  'unprotected',
  'foreign',
  'fork',
  'draft',
  'opt-out',
  'unlabelled',
  'stale-event',
  'failed-run',
  'wrong-base',
  'skipped-job',
  'mac-skipped',
  'mac-failed',
  'mac-queued',
  'mac-stale',
  'mac-missing',
  'mac-duplicate',
  'mac-rule-missing',
  'mac-rule-wrong-source',
  'ambiguous',
  'workflow-change',
  'test-change',
  'parser-change',
  'changed-head',
  'behind-base',
  'manual-other-branch',
  'manual-bad-number',
  'manual-no-review',
  'missing-review',
  'outsider-review',
  'bot-review',
  'self-review',
  'stale-review',
  'dismissed-review',
  'changed-review',
  'review-race',
]) {
  test('AUTO-2 blocks ' + blocked, async () => {
    const r = await verify(blocked)
    assert.equal(r.attempt, undefined)
    assert.ok(r.reason)
  })
}

test('AUTO-1 has one merge implementation and Renovate-native automerge is off', () => {
  const config = JSON.parse(readFileSync('renovate.json', 'utf8'))
  assert.equal(config.automerge, false)
  assert.equal(text.match(/github\.rest\.pulls\.merge\(/g)?.length, 1)
  assert.doesNotMatch(text, /uses: paulte\/automerge-action@/)
  assert.doesNotMatch(text, /uses: actions\/checkout@/)
  assert.doesNotMatch(text, /pull_request_target:/)
  assert.match(text, /workflow_dispatch:/)
  assert.match(text, /workflow_run:/)
})

test('AUTO-4 refuses a merge when the head changes after the last read', async () => {
  await assert.rejects(verify('merge-race'), /Head changed at merge/)
})
