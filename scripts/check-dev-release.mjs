import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const sha = /^[0-9a-f]{40}$/
const positive = /^[1-9][0-9]*$/
const repoName = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i
const workflowPath = '.github/workflows/release.yml'
const assert = (ok, message) => {
  if (!ok) throw Error(message)
}

export async function checkDevEnvironment(get) {
  const environment = await get('/environments/pages-dev')
  assert(
    environment.name === 'pages-dev' &&
      environment.can_admins_bypass !== true &&
      environment.protection_rules?.some(
        (rule) =>
          rule.type === 'required_reviewers' && rule.reviewers?.length > 0,
      ) &&
      environment.deployment_branch_policy?.protected_branches === false &&
      environment.deployment_branch_policy?.custom_branch_policies === true,
    'Configure the pages-dev environment with required reviewer approval and a custom main-only branch policy.',
  )
  const policy = await get(
    '/environments/pages-dev/deployment-branch-policies?per_page=100',
  )
  assert(
    policy.total_count === 1 &&
      policy.branch_policies?.length === 1 &&
      policy.branch_policies[0].name === 'main' &&
      [undefined, 'branch'].includes(policy.branch_policies[0].type),
    'Only the main branch may deploy to pages-dev.',
  )
}

const missingAssociation =
  'The verification run does not identify exactly one PR. Keep the PR open through the hosted checks; if it was merged or closed, use a fresh open PR instead of rerunning this one.'

function immutable(artifact) {
  return (
    artifact.expired === false &&
    Number.isSafeInteger(artifact.id) &&
    artifact.id > 0 &&
    /^sha256:[0-9a-f]{64}$/.test(artifact.digest ?? '')
  )
}

async function closedArtifactNumber(run, get) {
  const page = await get('/actions/runs/' + run.id + '/artifacts?per_page=100')
  if (
    !Array.isArray(page.artifacts) ||
    !Number.isSafeInteger(page.total_count) ||
    page.total_count !== page.artifacts.length ||
    page.total_count >= 100
  )
    return null
  const exactName = new RegExp(
    '^pages-pr-([1-9][0-9]*)-' + run.head_sha + '-' + run.run_attempt + '$',
  )
  const matches = page.artifacts
    .map((artifact) => ({
      artifact,
      number: artifact?.name?.match(exactName)?.[1],
    }))
    .filter(({ number }) => number)
  if (matches.length !== 1 || !immutable(matches[0].artifact)) return null
  const number = Number(matches[0].number)
  return Number.isSafeInteger(number) ? number : null
}

export async function selectCandidate(
  { repo, main, runId, allowClosedSkip = false },
  get,
) {
  assert(
    repoName.test(repo ?? '') &&
      sha.test(main ?? '') &&
      positive.test(runId ?? ''),
    'Invalid trusted repository, main commit or run ID.',
  )
  const run = await get('/actions/runs/' + runId)
  assert(
    String(run.id) === String(runId) &&
      run.path === workflowPath &&
      run.event === 'pull_request' &&
      run.status === 'completed' &&
      run.conclusion === 'success' &&
      run.repository?.full_name === repo &&
      run.head_repository?.full_name === repo &&
      sha.test(run.head_sha ?? '') &&
      Number.isSafeInteger(run.run_attempt) &&
      run.run_attempt > 0,
    'Expected the completed successful, same-repository PR verification run.',
  )
  const references = run.pull_requests
  // GitHub removes the PR association after some closures. Artifact identity
  // is a fallback ONLY for declining work, never for authorizing a preview.
  if (allowClosedSkip && Array.isArray(references) && references.length === 0) {
    const number = await closedArtifactNumber(run, get)
    assert(number !== null, missingAssociation)
    const closed = await get('/pulls/' + number)
    assert(
      closed.number === number &&
        closed.state === 'closed' &&
        closed.head?.repo?.full_name === repo &&
        closed.base?.repo?.full_name === repo &&
        closed.base.ref === 'main' &&
        closed.head.sha === run.head_sha,
      missingAssociation,
    )
    return { closed: String(number) }
  }
  assert(
    Array.isArray(references) && references.length === 1,
    missingAssociation,
  )
  const association = references[0]
  const prNumber = association?.number
  assert(
    Number.isSafeInteger(prNumber) &&
      prNumber > 0 &&
      association.head?.sha === run.head_sha &&
      association.base?.ref === 'main',
    'The PR run references an invalid head or base.',
  )
  const pr = await get('/pulls/' + prNumber)
  const exactPR =
    pr.number === prNumber &&
    pr.head?.repo?.full_name === repo &&
    pr.base?.repo?.full_name === repo &&
    pr.base.ref === 'main' &&
    pr.head.sha === run.head_sha
  if (allowClosedSkip && exactPR && pr.state === 'closed')
    return { closed: String(prNumber) }
  assert(
    exactPR &&
      pr.state === 'open' &&
      association.base.sha === main &&
      pr.base.sha === main,
    'Require an open same-repository PR on the current main and verified head.',
  )
  await checkDevEnvironment(get)
  const files = await get('/pulls/' + prNumber + '/files?per_page=100')
  assert(
    Array.isArray(files) &&
      files.length > 0 &&
      files.length < 100 &&
      files.every(
        ({ filename, previous_filename }) =>
          typeof filename === 'string' &&
          ![filename, previous_filename].some((name) =>
            name?.startsWith('.github/workflows/'),
          ),
      ),
    'PRs modifying workflows or with incomplete file evidence cannot publish a dev preview.',
  )
  const jobs = await get(
    '/actions/runs/' +
      runId +
      '/attempts/' +
      run.run_attempt +
      '/jobs?per_page=100',
  )
  for (const name of ['verify', 'candidate']) {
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
  const expected =
    'pages-pr-' + prNumber + '-' + run.head_sha + '-' + run.run_attempt
  const matches = artifacts.artifacts?.filter(
    (artifact) => artifact.name === expected,
  )
  assert(
    artifacts.total_count < 100 &&
      matches?.length === 1 &&
      immutable(matches[0]),
    'Expected one immutable, unexpired candidate artifact from this run attempt.',
  )
  return {
    artifact: String(matches[0].id),
    pr: String(prNumber),
    source: run.head_sha,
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
    assert(token, 'Read-only GitHub token missing.')
    const mode = process.argv[2]
    assert(
      mode === '--inspect' || mode === '--recheck',
      'Unknown preview verifier mode.',
    )
    const result = await selectCandidate(
      { repo, main, runId, allowClosedSkip: mode === '--inspect' },
      async (path) => {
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
      },
    )
    if (mode === '--recheck') {
      assert(
        result.artifact === process.env.EXPECTED_ARTIFACT &&
          result.pr === process.env.EXPECTED_PR &&
          result.source === process.env.SOURCE_SHA,
        'The approved artifact or PR identity changed before publishing.',
      )
    } else if (result.closed) {
      console.log('No preview needed: PR #' + result.closed + ' is closed.')
    } else {
      appendFileSync(
        process.env.GITHUB_OUTPUT,
        Object.entries(result)
          .map(([key, value]) => key + '=' + value + '\n')
          .join(''),
      )
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
