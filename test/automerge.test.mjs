import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const text = readFileSync('.github/workflows/automerge.yml', 'utf8')
const body = text.split('          script: |\n')[1].split('\n      - name:')[0]
  .split('\n').map(line => line.slice(12)).join('\n')
const gate = new (Object.getPrototypeOf(async function() {}).constructor)('github', 'context', 'core', body)
const sha = 'a'.repeat(40)
const base = 'b'.repeat(40)

async function verify(fault) {
  const result = {}
  const ref = {ref:'main', sha:base, repo:{id:10}}
  const head = {ref:'renovate/update', sha, repo:{id:10}}
  const record = {number:7, base:ref, head}
  const pr = {...record, state:'open', draft:false, user:{login:'renovate[bot]'},
    mergeable_state:'clean', changed_files:1, labels:[{name:'automerge'}]}
  const run = {id:14, run_number:20, run_attempt:1, head_sha:sha, head_branch:head.ref,
    head_repository:{id:10}, status:'completed', conclusion:'success', pull_requests:[record]}
  const validRules = [{type:'pull_request'}, {type:'required_status_checks', parameters:{
    strict_required_status_checks_policy:true,
    required_status_checks:[{context:'verify',integration_id:15368}]}}]
  const event = {...run, event:'pull_request', path:'.github/workflows/release.yml'}
  const context = {repo:{owner:'sandbox',repo:'sandbox'}, payload:{repository:{id:10}, workflow_run:event}}
  const job = {name:'verify', status:'completed', conclusion:'success', head_sha:sha}
  let calls = 0
  const data = value => ({data:value})
  if (fault === 'foreign') pr.user.login = 'unrelated'
  if (fault === 'fork') pr.head = {...head, repo:{id:11}}
  if (fault === 'draft') pr.draft = true
  if (fault === 'opt-out') pr.labels.push({name:'no-automerge'})
  if (fault === 'unlabelled') pr.labels = []
  if (fault === 'stale-event') event.head_sha = 'c'.repeat(40)
  if (fault === 'failed-run') run.conclusion = 'failure'
  if (fault === 'wrong-base') run.pull_requests = [{...record,base:{...ref,sha:'c'.repeat(40)}}]
  if (fault === 'skipped-job') job.conclusion = 'skipped'
  if (fault === 'ambiguous') event.pull_requests = [record, {...record,number:8}]
  if (fault === 'label-event') {
    delete context.payload.workflow_run
    context.payload.pull_request = {number:7, head}
  }
  const github = {
    request: async () => data(fault === 'unprotected' ? [] : validRules),
    rest: {
      pulls: {
        get: async () => data(++calls > 1 && fault === 'changed-head'
          ? {...pr, head:{...head,sha:'c'.repeat(40)}} : pr),
        listFiles: async () => data([{status:'modified',
          filename:fault === 'workflow-change' ? '.github/workflows/release.yml' : 'package-lock.json'}])
      },
      repos: {getBranch: async () => data({commit:{sha:base}})},
      actions: {
        listWorkflowRuns: async () => data({total_count:1,workflow_runs:[run]}),
        listJobsForWorkflowRunAttempt: async () => data({total_count:1,jobs:[job]})
      }
    }
  }
  await gate(github, context, {
    setOutput: (k,v) => { result[k] = v },
    notice: msg => { result.reason = msg }
  })
  return result
}

for (const allowed of ['verified-run', 'label-event']) {
  test('AUTO-2 allows ' + allowed + ' for the exact eligible PR', async () => {
    assert.equal((await verify(allowed)).number, '7')
  })
}
for (const blocked of ['unprotected','foreign','fork','draft','opt-out','unlabelled','stale-event',
  'failed-run','wrong-base','skipped-job','ambiguous','workflow-change','changed-head']) {
  test('AUTO-2 blocks ' + blocked, async () => {
    const r = await verify(blocked)
    assert.equal(r.number, undefined)
    assert.ok(r.reason)
  })
}

test('AUTO-1 has one merge implementation and Renovate-native automerge is off', () => {
  const config = JSON.parse(readFileSync('renovate.json', 'utf8'))
  assert.equal(config.automerge, false)
  assert.match(text, /uses: paulte\/automerge-action@[a-f0-9]{40}/)
  assert.doesNotMatch(text, /uses: actions\/checkout@/)
})
