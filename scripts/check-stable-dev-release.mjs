import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { checkDevEnvironment } from './check-dev-release.mjs'

const repository = 'paulte/scoutgovreformat'
const sha = /^[0-9a-f]{40}$/
const positive = /^[1-9][0-9]*$/
const assert = (ok, message) => {
  if (!ok) throw Error(message)
}

export async function assertCurrentMain(main, get) {
  assert(sha.test(main ?? ''), 'Expected a full verified main commit SHA.')
  const branch = await get('/git/ref/heads/main')
  assert(
    branch.ref === 'refs/heads/main' &&
      branch.object?.type === 'commit' &&
      branch.object.sha === main,
    'The verified commit is no longer current main; do not publish a stale revision.',
  )
}

export async function selectStableCandidate({ repo, main, runId }, get) {
  assert(
    repo === repository && sha.test(main ?? '') && positive.test(runId ?? ''),
    'Invalid trusted repository, main commit or run ID.',
  )
  await assertCurrentMain(main, get)
  await checkDevEnvironment(get)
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
      run.head_sha === main &&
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
  for (const name of ['verify', 'verify-macos', 'stable-dev-candidate']) {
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
  const expected = 'pages-main-' + main + '-' + run.run_attempt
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
  return {
    artifact: String(matches[0].id),
    source: main,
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
    if (process.argv[2] === '--current') {
      assert(
        main === process.env.SOURCE_SHA,
        'The approved main commit changed.',
      )
      await assertCurrentMain(main, get)
    } else {
      const result = await selectStableCandidate({ repo, main, runId }, get)
      if (process.argv[2] === '--recheck') {
        assert(
          result.artifact === process.env.EXPECTED_ARTIFACT &&
            result.source === process.env.SOURCE_SHA &&
            result.attempt === process.env.SOURCE_ATTEMPT,
          'The approved main artifact or commit changed before publishing.',
        )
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
