import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import {
  assertCurrentMain,
  assertStableCandidateUnchanged,
  selectStableCandidate,
} from '../scripts/check-stable-dev-release.mjs'
import {
  stableUploadNeeded,
  stampStableIndex,
} from '../scripts/stable-dev-marker.mjs'
import { checkPreviewAssets } from '../scripts/check-pages-preview.mjs'

const repo = 'paulte/scoutgovreformat'
const main = 'a'.repeat(40)
const other = 'b'.repeat(40)
const input = { repo, main, runId: '42' }
const refPath = '/git/ref/heads/main'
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

test('STABLE-DEV-2 rejects invalid artifacts and stale main commits', async () => {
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

test('D4 reproduces a docs-only push overtaking a verified app candidate', async () => {
  const selected = await selectStableCandidate(input, mock())
  assert.equal(selected.artifact, '93')

  const afterDocsMerge = async (path) =>
    path === refPath
      ? { ...fixture[refPath], object: { type: 'commit', sha: other } }
      : mock()(path)
  await assert.rejects(
    () => assertCurrentMain(selected.source, afterDocsMerge),
    /no longer current main/,
  )

  const docsRunPath = '/actions/runs/43'
  const docsGet = async (path) => {
    if (path === docsRunPath)
      return { ...fixture[runPath], id: 43, head_sha: other }
    if (path === docsRunPath + '/attempts/3/jobs?per_page=100')
      return {
        total_count: 2,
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
      }
    assert.doesNotMatch(
      path,
      /artifacts/,
      'docs-only must not select an artifact',
    )
    return afterDocsMerge(path)
  }
  assert.equal(
    await selectStableCandidate(
      { ...input, main: other, runId: '43', allowDocsOnlySkip: true },
      docsGet,
    ),
    null,
  )
})

test('only the exact eligible app artifact can continue across proven docs revisions', async () => {
  const liveDocs = mock(refPath, { object: { type: 'commit', sha: other } })
  const proof = (source, current) => source === main && current === other
  const candidate = { ...input, main: other, source: main, sourceAttempt: '3' }
  assert.deepEqual(await selectStableCandidate(candidate, liveDocs, proof), {
    source: main,
    artifact: '93',
    attempt: '3',
  })
  await assert.rejects(
    () => selectStableCandidate(candidate, liveDocs),
    /trusted workflow revision/,
  )
  await assert.rejects(
    () =>
      selectStableCandidate(
        { ...candidate, sourceAttempt: '2' },
        liveDocs,
        proof,
      ),
    /successful verification push/,
  )
  await assert.doesNotReject(() => assertCurrentMain(main, liveDocs, proof))
  await assert.rejects(
    () => assertCurrentMain(main, liveDocs, () => false),
    /no longer current main/,
  )
})

test('validated continuation does not allow mismatched trigger metadata or later mixed main', async () => {
  const docsHead = other
  const mixedHead = 'd'.repeat(40)
  const proof = (source, current) => source === main && current === docsHead
  const candidate = {
    ...input,
    main: docsHead,
    source: main,
    sourceAttempt: '3',
  }
  const current = (head) => ({ object: { type: 'commit', sha: head } })
  const wrongSource = async (path) => {
    if (path === refPath) return { ...fixture[refPath], ...current(docsHead) }
    return mock(runPath, { head_sha: docsHead })(path)
  }
  await assert.rejects(
    () => selectStableCandidate(candidate, wrongSource, proof),
    /successful verification push/,
  )
  let reads = 0
  const advancesDuringInspection = async (path) =>
    path === refPath
      ? {
          ...fixture[refPath],
          ...current(++reads === 1 ? docsHead : mixedHead),
        }
      : mock()(path)
  await assert.rejects(
    () => selectStableCandidate(candidate, advancesDuringInspection, proof),
    /no longer current main/,
  )
  assert.equal(reads, 2)
})

test('STABLE-DEV-3 stable proof allows only the dev project root and rejects wrong bytes', async () => {
  const url = 'https://scoutgovernance-dev.pages.dev/'
  const stage = {
    assets: new Map([['/index.html', { body: Buffer.from('staged') }]]),
    headers: { 'cache-control': 'no-store' },
  }
  await checkPreviewAssets(url, stage, async (target, init) => {
    assert.equal(target.href, url)
    assert.equal(init.redirect, 'error')
    return new Response('staged', { headers: stage.headers })
  })
  for (const wrong of [
    'https://scoutgovernance.pages.dev/',
    'https://pr13.scoutgovernance-dev.pages.dev/',
    url + '?changed',
  ]) {
    await assert.rejects(
      () =>
        checkPreviewAssets(wrong, stage, () => assert.fail('must not fetch')),
      /expected a fixed HTTPS/i,
    )
  }
  await assert.rejects(
    () =>
      checkPreviewAssets(
        url,
        stage,
        async () => new Response('different', { headers: stage.headers }),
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
  const [inspect, remaining] = workflow.split(/^  publish-main:/m)
  const [publish, proof] = remaining.split(/^  prove-stable-dev:/m)
  assert.match(inspect, /workflow_run\.event == 'push'/)
  assert.match(verify, /stable-dev-candidate:[\s\S]+needs: verify/)
  assert.match(publish, /^    environment: pages-stable-dev$/m)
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
    ['stable-dev-candidate', 30],
  ]) {
    const job = workflow.split(new RegExp(`^  ${name}:$`, 'm'))[1]
    assert.ok(job, `missing ${name} job`)
    const block = job.split(/^  [\w-]+:/m)[0]
    assert.match(block, new RegExp(`^    timeout-minutes: ${minutes}$`, 'm'))
  }
})

test('STABLE-DEV-6 fails closed if the sole environment or main policy drifts', async () => {
  const selected = await selectStableCandidate(input, mock())
  await assert.rejects(
    () => selectStableCandidate(input, mock(autoPath, { name: 'pages-dev' })),
    /the pages-stable-dev/,
  )
  await assert.rejects(
    () =>
      selectStableCandidate(
        input,
        mock(autoPath, { protection_rules: [{ type: 'required_reviewers' }] }),
      ),
    /the pages-stable-dev/,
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
          input,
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
      () => selectStableCandidate(input, mock(rulesPath, changed)),
      /protected main/,
    )
  }
  await assert.rejects(
    () =>
      selectStableCandidate(input, mock(runPath, { event: 'pull_request' })),
    /successful verification push/,
  )
  assert.doesNotThrow(() => assertStableCandidateUnchanged(selected, selected))
  assert.throws(
    () =>
      assertStableCandidateUnchanged(selected, { ...selected, attempt: '4' }),
    /run attempt changed/,
  )
})

test('STABLE-DEV-6 only the single upload step binds explicitly named Dev secrets', () => {
  const workflow = readFileSync(
    '.github/workflows/pages-stable-dev.yml',
    'utf8',
  )
  assert.doesNotMatch(workflow, /secrets\s*\[|toJSON\s*\(\s*secrets/i)
  const [beforeUpload, afterUpload] = workflow.split(
    /^      - name: Deploy the verified stable build$/m,
  )
  assert.ok(afterUpload)
  const [upload, proof] = afterUpload.split(/^  prove-stable-dev:/m)
  assert.doesNotMatch(beforeUpload + proof, /secrets\./)
  assert.deepEqual(
    [...upload.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]),
    ['CLOUDFLARE_STABLE_DEV_API_TOKEN', 'CLOUDFLARE_STABLE_DEV_ACCOUNT_ID'],
  )
  assert.match(upload, /run: sh scripts\/publish-stable-dev\.sh/)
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

test('STABLE-DEV-2 uploader checks main at the last local boundary, not atomically with upload', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'scout-stable-dev-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const uploader = resolve('scripts/publish-stable-dev.sh')
  const wranglerDir = join(dir, 'tools/pages-publish/node_modules/.bin')
  mkdirSync(wranglerDir, { recursive: true })
  const trace = join(dir, 'trace')
  const head = join(dir, 'head')
  writeFileSync(
    join(dir, 'node'),
    `#!/bin/sh
set -eu
case "$*" in
  'scripts/check-pages-target.mjs')
    printf '%s\n' target >> "$TRACE"
    printf '%s\n' scoutgovernance-dev.pages.dev
    ;;
  'scripts/stable-dev-marker.mjs --upload-needed')
    printf '%s\n' marker >> "$TRACE"
    printf '%s\n' "$UPLOAD_NEEDED"
    ;;
  'scripts/check-stable-dev-release.mjs --current')
    printf '%s\n' current >> "$TRACE"
    test "$(cat "$HEAD_FILE")" = app-a
    if [ "$ADVANCE_AFTER_READ" = yes ]; then
      printf '%s\n' app-b > "$HEAD_FILE"
    fi
    ;;
  *) exit 79 ;;
esac
`,
    { mode: 0o700 },
  )
  writeFileSync(
    join(wranglerDir, 'wrangler'),
    `#!/bin/sh
set -eu
test "$*" = 'pages deploy dist/release --project-name scoutgovernance-dev --branch main'
printf 'upload saw %s\n' "$(cat "$HEAD_FILE")" >> "$TRACE"
`,
    { mode: 0o700 },
  )
  for (const scenario of [
    {
      initial: 'app-b',
      uploadNeeded: 'yes',
      advance: 'no',
      status: 1,
      calls: ['target', 'marker', 'current'],
    },
    {
      initial: 'app-a',
      uploadNeeded: 'no',
      advance: 'no',
      status: 0,
      calls: ['target', 'marker'],
    },
    {
      initial: 'app-a',
      uploadNeeded: 'yes',
      advance: 'yes',
      status: 0,
      calls: ['target', 'marker', 'current', 'upload saw app-b'],
    },
  ]) {
    writeFileSync(trace, '')
    writeFileSync(head, scenario.initial + '\n')
    const result = spawnSync('sh', [uploader], {
      cwd: dir,
      env: {
        PATH: dir + ':' + process.env.PATH,
        CLOUDFLARE_ACCOUNT_ID: 'synthetic-account',
        CLOUDFLARE_API_TOKEN: 'synthetic-token',
        TRACE: trace,
        HEAD_FILE: head,
        UPLOAD_NEEDED: scenario.uploadNeeded,
        ADVANCE_AFTER_READ: scenario.advance,
      },
      encoding: 'utf8',
    })
    assert.ifError(result.error)
    assert.equal(result.status, scenario.status, result.stderr)
    assert.deepEqual(
      readFileSync(trace, 'utf8').trim().split('\n'),
      scenario.calls,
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
  assert.match(inspect, /Selected environment/)
  assert.match(inspect, /the shared Dev URL has not yet been verified/)
  assert.doesNotMatch(inspect, /Verified stable Dev|secrets\./)
  const proof = publish.split(/^  prove-stable-dev:/m)[1]
  assert.match(proof, /Verified stable Dev/)
})

test('stable publication skips an exact replay and refuses a newer source attempt', async () => {
  const address = 'https://scoutgovernance-dev.pages.dev/'
  const id = main + '.42.3'
  const staged = stampStableIndex('<meta charset="utf-8">', id)
  const read = (body) => async (url) => ({
    status: 200,
    redirected: false,
    url: url.href,
    text: async () => body,
    arrayBuffer: async () => Buffer.from(body),
  })
  assert.equal(
    await stableUploadNeeded(address, staged, id, read(staged)),
    false,
  )
  const newer = stampStableIndex('<meta charset="utf-8">', main + '.42.4')
  await assert.rejects(
    () => stableUploadNeeded(address, staged, id, read(newer)),
    /newer deployment/,
  )
  const prior = stampStableIndex('<meta charset="utf-8">', other + '.41.1')
  assert.equal(await stableUploadNeeded(address, staged, id, read(prior)), true)
  await assert.rejects(
    () => stableUploadNeeded(address, staged, id, read('<html>')),
    /valid hosted/,
  )
})
