import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  assertCurrentMain,
  assertStableCandidateUnchanged,
  selectStableCandidate,
} from '../scripts/check-stable-dev-release.mjs'
import { checkPreviewAssets } from '../scripts/check-pages-preview.mjs'

const repo = 'paulte/scoutgovreformat'
const main = 'a'.repeat(40)
const other = 'b'.repeat(40)
const input = { repo, main, runId: '42' }
const refPath = '/git/ref/heads/main'
const envPath = '/environments/pages-dev'
const autoPath = '/environments/pages-stable-dev'
const policySuffix = '/deployment-branch-policies?per_page=100'
const rulesPath = '/rules/branches/main'
const protectedRules = [
  { type: 'pull_request' },
  { type: 'deletion' },
  { type: 'non_fast_forward' },
  {
    type: 'required_status_checks',
    parameters: {
      strict_required_status_checks_policy: true,
      required_status_checks: [{ context: 'verify', integration_id: 15368 }],
    },
  },
]
const runPath = '/actions/runs/42'
const jobsPath = runPath + '/attempts/3/jobs?per_page=100'
const artPath = runPath + '/artifacts?per_page=100'
const jobs = ['verify', 'stable-dev-candidate'].map((name) => ({
  name,
  conclusion: 'success',
}))
const artifact = {
  id: 93,
  name: 'pages-main-' + main + '-3',
  expired: false,
  digest: 'sha256:' + 'c'.repeat(64),
}
const fixture = {
  [refPath]: { ref: 'refs/heads/main', object: { type: 'commit', sha: main } },
  [envPath]: {
    name: 'pages-dev',
    can_admins_bypass: false,
    protection_rules: [{ type: 'required_reviewers', reviewers: [{ id: 1 }] }],
    deployment_branch_policy: {
      protected_branches: false,
      custom_branch_policies: true,
    },
  },
  [autoPath]: {
    name: 'pages-stable-dev',
    protection_rules: [{ type: 'branch_policy' }],
    deployment_branch_policy: {
      protected_branches: false,
      custom_branch_policies: true,
    },
  },
  [autoPath + policySuffix]: {
    total_count: 1,
    branch_policies: [{ name: 'main', type: 'branch' }],
  },
  [rulesPath]: protectedRules,
  [envPath + policySuffix]: {
    total_count: 1,
    branch_policies: [{ name: 'main', type: 'branch' }],
  },
  [runPath]: {
    id: 42,
    path: '.github/workflows/release.yml',
    event: 'push',
    status: 'completed',
    conclusion: 'success',
    repository: { full_name: repo, private: false },
    head_repository: { full_name: repo },
    head_branch: 'main',
    head_sha: main,
    run_attempt: 3,
  },
  [jobsPath]: { total_count: 3, jobs },
  [artPath]: { total_count: 1, artifacts: [artifact] },
}
const mock = (pathToChange, fields) => async (path) => {
  assert.ok(Object.hasOwn(fixture, path), 'unexpected GitHub route: ' + path)
  return path === pathToChange
    ? Array.isArray(fields)
      ? fields
      : { ...fixture[path], ...fields }
    : fixture[path]
}

test('STABLE-DEV-1 only a successful ordinary verification push of the current main commit can publish', async () => {
  assert.deepEqual(await selectStableCandidate(input, mock()), {
    source: main,
    artifact: '93',
    attempt: '3',
    environment: 'pages-dev',
  })
  for (const bad of [
    { event: 'pull_request' },
    { event: 'workflow_dispatch' },
    { head_branch: 'feature' },
    { head_sha: other },
    { conclusion: 'cancelled' },
    { status: 'in_progress' },
    { repository: { full_name: repo, private: true } },
    { head_repository: { full_name: 'fork/scoutgovreformat' } },
    { path: '.github/workflows/another.yml' },
  ]) {
    await assert.rejects(
      () => selectStableCandidate(input, mock(runPath, bad)),
      /successful verification push/,
    )
  }
  for (const conclusion of ['failure', 'skipped', 'cancelled', null]) {
    const failed = jobs.map((job) =>
      job.name === 'verify' ? { ...job, conclusion } : job,
    )
    await assert.rejects(
      () => selectStableCandidate(input, mock(jobsPath, { jobs: failed })),
      /successful verify/,
    )
  }
})

test('only inspect can accept an exact docs-only run without an artifact', async () => {
  const evidence = mock(jobsPath, {
    jobs: [
      {
        ...jobs[0],
        steps: [
          {
            name: 'Markdown-only change (documentation checks)',
            conclusion: 'success',
          },
        ],
      },
      { ...jobs[1], conclusion: 'skipped' },
    ],
  })
  assert.equal(
    await selectStableCandidate(
      { ...input, allowDocsOnlySkip: true },
      evidence,
    ),
    null,
  )
  await assert.rejects(
    () => selectStableCandidate(input, evidence),
    /successful stable-dev-candidate/,
  )
})

test('STABLE-DEV-2 denies missing approvals, wrong policies and changed or stale exact candidates', async () => {
  await assert.rejects(
    () => selectStableCandidate(input, mock(envPath, { protection_rules: [] })),
    /required reviewer/,
  )
  await assert.rejects(
    () =>
      selectStableCandidate(input, mock(envPath, { can_admins_bypass: true })),
    /required reviewer/,
  )
  await assert.rejects(
    () =>
      selectStableCandidate(
        input,
        mock(envPath + '/deployment-branch-policies?per_page=100', {
          branch_policies: [{ name: 'main', type: 'tag' }],
        }),
      ),
    /Only the main branch/,
  )
  for (const artifacts of [
    [],
    [artifact, artifact],
    [{ ...artifact, expired: true }],
    [{ ...artifact, name: artifact.name.replace(/-3$/, '-2') }],
    [{ ...artifact, digest: null }],
  ]) {
    await assert.rejects(
      () => selectStableCandidate(input, mock(artPath, { artifacts })),
      /immutable/,
    )
  }
  const stale = mock(refPath, { object: { type: 'commit', sha: other } })
  await assert.rejects(
    () => selectStableCandidate(input, stale),
    /no longer current main/,
  )
  await assert.rejects(
    () => assertCurrentMain(main, stale),
    /no longer current main/,
  )
  await assert.doesNotReject(() => assertCurrentMain(main, mock()))
})

test('STABLE-DEV-3 stable proof allows only the dev project root and rejects wrong bytes', async () => {
  const url = 'https://scoutgovernance-dev.pages.dev/'
  const stage = {
    assets: new Map([['/index.html', { body: Buffer.from('staged') }]]),
    headers: { 'cache-control': 'no-store' },
  }
  await checkPreviewAssets(
    url,
    stage,
    async (target, init) => {
      assert.equal(target.href, url)
      assert.equal(init.redirect, 'error')
      return new Response('staged', { headers: stage.headers })
    },
    'stable-dev',
  )
  for (const wrong of [
    'https://scoutgovernance.pages.dev/',
    'https://pr13.scoutgovernance-dev.pages.dev/',
    url + '?changed',
  ]) {
    await assert.rejects(
      () =>
        checkPreviewAssets(
          wrong,
          stage,
          () => assert.fail('must not fetch'),
          'stable-dev',
        ),
      /expected a fixed HTTPS/i,
    )
  }
  await assert.rejects(
    () => checkPreviewAssets(url, stage, () => assert.fail('must not fetch')),
    /expected a fixed HTTPS/i,
  )
  await assert.rejects(
    () =>
      checkPreviewAssets(
        url,
        stage,
        async () => new Response('different', { headers: stage.headers }),
        'stable-dev',
      ),
    /hosted bytes differ/,
  )
})

test('STABLE-DEV-4 pipeline keeps credentials and destinations separated', () => {
  const workflow = readFileSync(
    '.github/workflows/pages-stable-dev.yml',
    'utf8',
  )
  const verify = readFileSync('.github/workflows/release.yml', 'utf8')
  const pr = readFileSync('.github/workflows/pages-dev.yml', 'utf8')
  const [inspect, remaining] = workflow.split(/^  publish-main:/m)
  const [publish, proof] = remaining.split(/^  prove-stable-dev:/m)
  assert.match(inspect, /workflow_run\.event == 'push'/)
  assert.match(verify, /stable-dev-candidate:[\s\S]+needs: verify/)
  assert.match(pr, /--branch "pr\$PR"/)
  assert.match(pr, /environment: pages-dev/)
  assert.doesNotMatch(pr, /PAGES_STABLE_DEV_AUTO|CLOUDFLARE_STABLE_DEV_/)
  assert.match(
    publish,
    /environment: \$\{\{ needs\.inspect\.outputs\.environment \}\}/,
  )
  assert.match(
    publish,
    /EXPECTED_ENVIRONMENT: \$\{\{ needs\.inspect\.outputs\.environment \}\}/,
  )
  assert.match(publish, /group: pages-stable-dev/)
  assert.match(publish, /cancel-in-progress: false/)
  const uploader = readFileSync('scripts/publish-stable-dev.sh', 'utf8')
  assert.match(uploader, /--branch main/)
  assert.match(uploader, /test "\$hostname" = scoutgovernance-dev\.pages\.dev/)
  assert.match(publish, /artifact-ids:/)
  assert.match(publish, /--verify "\$SOURCE_SHA" "\$MANIFEST_SHA"/)
  assert.match(proof, /check-pages-preview\.mjs --stable-dev/)
  assert.doesNotMatch(
    inspect + proof + verify,
    /CLOUDFLARE_(STABLE_DEV_|DEV_)?API_TOKEN/,
  )
  assert.doesNotMatch(workflow, /scoutgovernance\.pages\.dev|refs\/tags\//)
})

test('STABLE-DEV-1 allows more setup time only for the stable Dev candidate', () => {
  const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
  for (const [name, minutes] of [
    ['verify', 12],
    ['candidate', 12],
    ['stable-dev-candidate', 30],
  ]) {
    const job = workflow.split(new RegExp(`^  ${name}:$`, 'm'))[1]
    assert.ok(job, `missing ${name} job`)
    const block = job.split(/^  [\w-]+:/m)[0]
    assert.match(block, new RegExp(`^    timeout-minutes: ${minutes}$`, 'm'))
  }
})

test('STABLE-DEV-6 opt-in changes only the stable environment and fails closed if its policy drifts', async () => {
  const automatic = { ...input, automatic: 'true' }
  const selected = await selectStableCandidate(automatic, mock())
  assert.equal(selected.environment, 'pages-stable-dev')
  assert.equal(
    (await selectStableCandidate({ ...input, automatic: 'false' }, mock()))
      .environment,
    'pages-dev',
  )
  await assert.rejects(
    () => selectStableCandidate({ ...input, automatic: 'yes' }, mock()),
    /must be true, false or unset/,
  )
  await assert.rejects(
    () =>
      selectStableCandidate(automatic, mock(autoPath, { name: 'pages-dev' })),
    /separate pages-stable-dev/,
  )
  await assert.rejects(
    () =>
      selectStableCandidate(
        automatic,
        mock(autoPath, { protection_rules: [{ type: 'required_reviewers' }] }),
      ),
    /separate pages-stable-dev/,
  )
  for (const branch_policies of [
    [{ name: 'main', type: 'tag' }],
    [
      { name: 'main', type: 'branch' },
      { name: 'dev', type: 'branch' },
    ],
    [{ name: '*', type: 'branch' }],
  ]) {
    await assert.rejects(
      () =>
        selectStableCandidate(
          automatic,
          mock(autoPath + policySuffix, { branch_policies }),
        ),
      /Only the main branch/,
    )
  }
  for (const changed of [
    protectedRules.slice(1),
    protectedRules.slice(0, -1),
    [
      ...protectedRules.slice(0, -1),
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: true,
          required_status_checks: [{ context: 'verify' }],
        },
      },
    ],
  ]) {
    await assert.rejects(
      () => selectStableCandidate(automatic, mock(rulesPath, changed)),
      /protected main/,
    )
  }
  await assert.rejects(
    () =>
      selectStableCandidate(
        automatic,
        mock(runPath, { event: 'pull_request' }),
      ),
    /successful verification push/,
  )
  const original = await selectStableCandidate(input, mock())
  assert.doesNotThrow(() => assertStableCandidateUnchanged(selected, selected))
  assert.throws(
    () => assertStableCandidateUnchanged(selected, original),
    /deployment mode changed/,
  )
})

test('STABLE-DEV-6 both publishing steps bind only their named environment secrets', () => {
  const workflow = readFileSync(
    '.github/workflows/pages-stable-dev.yml',
    'utf8',
  )
  assert.doesNotMatch(workflow, /secrets\s*\[|toJSON\s*\(\s*secrets/i)
  const [beforeUpload, reviewed, automatic] = workflow.split(
    /^      - name: Deploy the (?:reviewed|automatic) stable build$/m,
  )
  assert.ok(reviewed && automatic, 'expected one step for each mode')
  const [autoStep, proof] = automatic.split(/^  prove-stable-dev:/m)
  assert.doesNotMatch(beforeUpload + proof, /secrets\./)
  for (const [step, environment, secretPrefix] of [
    [reviewed, 'pages-dev', 'CLOUDFLARE_DEV_'],
    [autoStep, 'pages-stable-dev', 'CLOUDFLARE_STABLE_DEV_'],
  ]) {
    assert.ok(
      step.includes(
        "if: needs.inspect.outputs.environment == '" + environment + "'",
      ),
    )
    assert.deepEqual(
      [...step.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]),
      [secretPrefix + 'API_TOKEN', secretPrefix + 'ACCOUNT_ID'],
    )
    assert.match(step, /run: sh scripts\/publish-stable-dev\.sh/)
  }
})

test('STABLE-DEV-6 uploader stops locally when either credential is absent', () => {
  for (const credentials of [
    { CLOUDFLARE_ACCOUNT_ID: 'synthetic-dev-account' },
    { CLOUDFLARE_API_TOKEN: 'synthetic-dev-token' },
  ]) {
    const result = spawnSync('sh', ['scripts/publish-stable-dev.sh'], {
      env: { PATH: process.env.PATH, ...credentials },
      encoding: 'utf8',
    })
    assert.ifError(result.error)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.equal(
      result.stderr.trim(),
      'Deployment environment credentials are missing.',
    )
  }
})

test('STABLE-DEV-6 candidate summary does not claim live deployment', () => {
  const workflow = readFileSync(
    '.github/workflows/pages-stable-dev.yml',
    'utf8',
  )
  const [inspect, publish] = workflow.split(/^  publish-main:/m)
  assert.ok(publish)
  assert.ok(
    inspect.includes(
      'PUBLISH_ENVIRONMENT: ${{ steps.identity.outputs.environment }}',
    ),
  )
  assert.match(inspect, /Selected environment/)
  assert.match(inspect, /the shared Dev URL has not yet been verified/)
  assert.doesNotMatch(inspect, /Verified stable Dev|secrets\./)
  const proof = publish.split(/^  prove-stable-dev:/m)[1]
  assert.match(proof, /Verified stable Dev/)
})
