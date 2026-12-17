import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { proveDocsOnlyContinuation } from './docs-only-continuation.mjs'

const repository = 'paulte/scoutgovreformat'
const sha = /^[0-9a-f]{40}$/
const positive = /^[1-9][0-9]*$/
const assert = (ok, message) => {
  if (!ok) throw Error(message)
}

export async function assertCurrentMain(main, get, prove = () => false) {
  assert(sha.test(main ?? ''), 'Expected a full verified main commit SHA.')
  const branch = await get('/git/ref/heads/main')
  assert(
    branch.ref === 'refs/heads/main' &&
      branch.object?.type === 'commit' &&
      sha.test(branch.object.sha ?? '') &&
      (branch.object.sha === main || prove(main, branch.object.sha)),
    'The verified commit is no longer current main; do not publish a stale revision.',
  )
}

export async function checkAutomaticStableEnvironment(get) {
  const path = '/environments/pages-stable-dev'
  const environment = await get(path)
  assert(
    environment.name === 'pages-stable-dev' &&
      environment.deployment_branch_policy?.protected_branches === false &&
      environment.deployment_branch_policy?.custom_branch_policies === true &&
      Array.isArray(environment.protection_rules) &&
      environment.protection_rules.every(
        (rule) => rule?.type === 'branch_policy',
      ),
    'Configure the pages-stable-dev environment with a custom main-only branch policy and no approval or wait timer.',
  )
  const policy = await get(path + '/deployment-branch-policies?per_page=100')
  assert(
    policy.total_count === 1 &&
      policy.branch_policies?.length === 1 &&
      policy.branch_policies[0]?.name === 'main' &&
      policy.branch_policies[0]?.type === 'branch',
    'Only the main branch may deploy to pages-stable-dev.',
  )
}

async function checkAutomaticMainRules(get) {
  const rules = await get('/rules/branches/main')
  assert(
    Array.isArray(rules) &&
      ['pull_request', 'deletion', 'non_fast_forward'].every((type) =>
        rules.some((rule) => rule?.type === type),
      ) &&
      rules.some(
        (rule) =>
          rule?.type === 'required_status_checks' &&
          rule.parameters?.strict_required_status_checks_policy === true &&
          Array.isArray(rule.parameters?.required_status_checks) &&
          rule.parameters.required_status_checks.some(
            (check) =>
              check?.context === 'verify' && check.integration_id === 15368,
          ),
      ),
    'Automatic stable Dev requires protected main and strict GitHub Actions verify.',
  )
}

export function assertStableCandidateUnchanged(result, expected) {
  assert(
    result.artifact === expected.artifact &&
      result.source === expected.source &&
      result.attempt === expected.attempt,
    'The verified main artifact, commit or run attempt changed before publishing.',
  )
}

export async function selectStableCandidate(
  {
    repo,
    main,
    source = main,
    runId,
    sourceAttempt,
    allowDocsOnlySkip = false,
  },
  get,
  prove = () => false,
) {
  assert(
    repo === repository && sha.test(main ?? '') && positive.test(runId ?? ''),
    'Invalid trusted repository, main commit or run ID.',
  )
  assert(
    sha.test(source ?? '') && (source === main || prove(source, main)),
    'Expected the trusted workflow revision to match the source or a Markdown-only continuation.',
  )
  await assertCurrentMain(source, get, prove)
  await checkAutomaticStableEnvironment(get)
  await checkAutomaticMainRules(get)
  const run = await get('/actions/runs/' + runId)
  assert(
    String(run.id) === runId &&
      run.path === '.github/workflows/release.yml' &&
      run.event === 'push' &&
      run.status === 'completed' &&
      run.conclusion === 'success' &&
      run.repository?.full_name === repo &&
      run.repository.private === false &&
      run.head_repository?.full_name === repo &&
      run.head_branch === 'main' &&
      run.head_sha === source &&
      (sourceAttempt === undefined ||
        String(run.run_attempt) === sourceAttempt) &&
      Number.isSafeInteger(run.run_attempt) &&
      run.run_attempt > 0,
    'Expected a completed successful verification push for this exact main commit.',
  )
  const jobs = await get(
    '/actions/runs/' +
      runId +
      '/attempts/' +
      run.run_attempt +
      '/jobs?per_page=100',
  )
  const verify = jobs.jobs?.filter((job) => job.name === 'verify')
  const candidate = jobs.jobs?.filter(
    (job) => job.name === 'stable-dev-candidate',
  )
  if (
    allowDocsOnlySkip &&
    jobs.total_count < 100 &&
    verify?.length === 1 &&
    verify[0].conclusion === 'success' &&
    verify[0].steps?.some(
      (step) =>
        step.name === 'Markdown-only change (documentation checks)' &&
        step.conclusion === 'success',
    ) &&
    candidate?.length === 1 &&
    candidate[0].conclusion === 'skipped'
  ) {
    return null
  }
  for (const name of ['verify', 'stable-dev-candidate']) {
    const matches = jobs.jobs?.filter((job) => job.name === name)
    assert(
      jobs.total_count < 100 &&
        matches?.length === 1 &&
        matches[0].conclusion === 'success',
      'Missing successful ' + name + ' job on this run attempt.',
    )
  }

  const artifacts = await get(
    '/actions/runs/' + runId + '/artifacts?per_page=100',
  )
  const expected = 'pages-main-' + source + '-' + run.run_attempt
  const matches = artifacts.artifacts?.filter(
    (artifact) => artifact.name === expected,
  )
  assert(
    artifacts.total_count < 100 &&
      matches?.length === 1 &&
      matches[0].expired === false &&
      Number.isSafeInteger(matches[0].id) &&
      matches[0].id > 0 &&
      /^sha256:[0-9a-f]{64}$/.test(matches[0].digest ?? ''),
    'Expected one immutable, unexpired main artifact from this run attempt.',
  )
  await assertCurrentMain(source, get, prove)
  return {
    artifact: String(matches[0].id),
    source,
    attempt: String(run.run_attempt),
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const {
      GITHUB_REPOSITORY: repo,
      GITHUB_SHA: main,
      SOURCE_RUN_ID: runId,
      GH_TOKEN: token,
    } = process.env
    assert(
      repo === repository && token,
      'Expected the trusted repository and read-only GitHub token.',
    )
    const get = async (path) => {
      const response = await fetch(
        'https://api.github.com/repos/' + repo + path,
        {
          headers: {
            Authorization: 'Bearer ' + token,
            Accept: 'application/vnd.github+json',
          },
          redirect: 'error',
        },
      )
      assert(response.ok, 'Cannot read trusted GitHub verification metadata.')
      return response.json()
    }
    assert(
      sha.test(process.env.SOURCE_SHA ?? '') &&
        positive.test(process.env.SOURCE_ATTEMPT ?? ''),
      'Expected an exact source event SHA and attempt.',
    )
    {
      const result = await selectStableCandidate(
        {
          repo,
          main,
          runId,
          source: process.env.SOURCE_SHA,
          sourceAttempt: process.env.SOURCE_ATTEMPT,
          allowDocsOnlySkip: process.argv[2] === '--inspect',
        },
        get,
        proveDocsOnlyContinuation,
      )
      if (!result) {
        console.log('Markdown-only push: no Stable Dev deployment is needed.')
      } else if (['--recheck', '--current'].includes(process.argv[2])) {
        assertStableCandidateUnchanged(result, {
          artifact: process.env.EXPECTED_ARTIFACT,
          source: process.env.SOURCE_SHA,
          attempt: process.env.SOURCE_ATTEMPT,
        })
      } else {
        appendFileSync(
          process.env.GITHUB_OUTPUT,
          'artifact=' +
            result.artifact +
            '\nsource=' +
            result.source +
            '\nattempt=' +
            result.attempt +
            '\n',
        )
      }
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
