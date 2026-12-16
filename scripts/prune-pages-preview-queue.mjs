import { pathToFileURL } from 'node:url'

const sha = /^[a-f0-9]{40}$/
const id = /^[1-9][0-9]*$/
const label = /^PR preview source ([1-9][0-9]*)$/
const previewPath = '.github/workflows/pages-dev.yml'
const verifyPath = '.github/workflows/release.yml'

function sourceId(run, repo) {
  if (
    run?.status !== 'waiting' ||
    run.event !== 'workflow_run' ||
    !id.test(String(run.id)) ||
    run.path !== previewPath ||
    run.head_branch !== 'main' ||
    run.repository?.full_name !== repo ||
    run.head_repository?.full_name !== repo
  )
    return null
  return run.display_title?.match(label)?.[1] ?? null
}

export function approvalExpired(createdAt, now = Date.now()) {
  const created = Date.parse(createdAt)
  return !Number.isFinite(created) || now - created >= 48 * 60 * 60 * 1000
}

export async function reviewQueue(
  { repo, apply = false, now = Date.now() },
  io,
) {
  const listed = await io.get(
    '/actions/workflows/pages-dev.yml/runs?status=waiting&per_page=100',
  )
  if (
    !Array.isArray(listed.workflow_runs) ||
    !Number.isSafeInteger(listed.total_count) ||
    listed.total_count > 100
  )
    throw Error('Waiting preview inventory missing or incomplete.')

  const main = await io.get('/branches/main')
  if (!sha.test(main.commit?.sha ?? ''))
    throw Error('Current main SHA missing.')

  const report = []
  for (const run of listed.workflow_runs) {
    const linked = sourceId(run, repo)
    if (!linked) continue
    const live = await io.get('/actions/runs/' + run.id)
    if (sourceId(live, repo) !== linked) continue
    const sourceRun = linked
    const source = await io.get('/actions/runs/' + sourceRun)
    const prRef = source.pull_requests?.[0]
    if (
      String(source.id) !== sourceRun ||
      source.path !== verifyPath ||
      source.event !== 'pull_request' ||
      source.status !== 'completed' ||
      source.conclusion !== 'success' ||
      source.repository?.full_name !== repo ||
      source.head_repository?.full_name !== repo ||
      !sha.test(source.head_sha ?? '') ||
      !Number.isSafeInteger(source.run_attempt) ||
      source.run_attempt < 1 ||
      !sha.test(live.head_sha ?? '')
    )
      continue

    // GitHub can drop the PR association after closure. Recover it only
    // from a unique exact-attempt artifact on the original verification run.
    const artifacts = await io.get(
      '/actions/runs/' + sourceRun + '/artifacts?per_page=100',
    )
    const artifactName = new RegExp(
      '^pages-pr-([1-9][0-9]*)-' +
        source.head_sha +
        '-' +
        source.run_attempt +
        '$',
    )
    if (
      !Number.isSafeInteger(artifacts.total_count) ||
      artifacts.total_count > 100 ||
      !Array.isArray(artifacts.artifacts)
    )
      continue
    const matches = artifacts.artifacts
      .map((artifact) => artifact.name?.match(artifactName)?.[1])
      .filter(Boolean)
    if (matches.length !== 1) continue
    const number = matches[0]

    const pr = await io.get('/pulls/' + number)
    if (
      String(pr.number) !== number ||
      pr.base?.repo?.full_name !== repo ||
      pr.head?.repo?.full_name !== repo ||
      pr.base.ref !== 'main' ||
      !sha.test(pr.head.sha ?? '') ||
      !sha.test(pr.base.sha ?? '') ||
      (pr.state === 'open' &&
        (source.pull_requests?.length !== 1 ||
          prRef?.number !== pr.number ||
          prRef.head?.sha !== source.head_sha ||
          prRef.base?.ref !== 'main' ||
          prRef.base?.sha !== live.head_sha))
    )
      continue
    const staleBase =
      main.commit.sha !== live.head_sha || pr.base.sha !== live.head_sha
    let reason
    if (pr.state === 'closed') reason = 'closed PR'
    else if (pr.state === 'open' && pr.head.sha !== source.head_sha)
      reason = 'superseded head'
    else if (pr.state === 'open' && staleBase)
      reason = 'superseded base'
    else if (
      pr.state === 'open' &&
      Number.isFinite(Date.parse(live.created_at)) &&
      approvalExpired(live.created_at, now)
    )
      reason = '48-hour review window expired'
    if (!reason) continue

    if (apply) {
      const latest = await io.get('/actions/runs/' + run.id)
      if (sourceId(latest, repo) !== linked) continue
      await io.cancel(run.id)
    }
    report.push({ run: run.id, pr: pr.number, reason, cancelled: apply })
  }
  return report
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { GH_TOKEN: token, GITHUB_REPOSITORY: repo } = process.env
  if (!token || repo !== 'paulte/scoutgovreformat')
    throw Error('Expected the canonical repository and workflow token.')
  const request = async (path, method = 'GET') => {
    const result = await fetch('https://api.github.com/repos/' + repo + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
      },
      redirect: 'error',
    })
    if (!result.ok)
      throw Error('GitHub ' + method + ' returned ' + result.status)
    return method === 'GET' ? result.json() : undefined
  }
  if (process.argv[2] === '--require-fresh') {
    const own = process.env.GITHUB_RUN_ID
    if (!id.test(own ?? '')) throw Error('Missing preview workflow run ID.')
    const run = await request('/actions/runs/' + own)
    const main = await request('/branches/main')
    if (
      String(run.id) !== own ||
      run.path !== previewPath ||
      run.event !== 'workflow_run' ||
      run.repository?.full_name !== repo ||
      run.head_branch !== 'main' ||
      run.head_repository?.full_name !== repo ||
      !sha.test(main.commit?.sha ?? '') ||
      main.commit.sha !== run.head_sha ||
      approvalExpired(run.created_at)
    )
      throw Error('Preview review window expired or run identity is not valid.')
  } else {
    const report = await reviewQueue(
      { repo, apply: process.argv[2] === '--apply' },
      {
        get: request,
        cancel: (run) => request('/actions/runs/' + run + '/cancel', 'POST'),
      },
    )
    console.log(JSON.stringify(report))
  }
}
