import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { gitBlobSHA, planPRRepair } from './pr-repair-plan.mjs'

export const repo = 'paulte/scoutgovreformat'
export const branch = 'test/scout-format-app-proof'
export const file = 'docs/format-webhook-pilot.md'
const pilotNumber = Number(process.env.PILOT_PR ?? '70')
const sha = /^[a-f0-9]{40}$/
// This pilot authorizes exactly one synthetic before/after pair, not arbitrary patches.
const originalBlob = '5e634a2396a38c864a040e7ea0908d65b9be8d65'
const formattedBlob = '50c4a36cb3edcf0619d884e37e7168889862a565'

export function pilotEligible({ pr, files, head, main, refHead, mergeBase }) {
  return (
    sha.test(head ?? '') &&
    sha.test(main ?? '') &&
    Number.isSafeInteger(pilotNumber) &&
    pilotNumber > 0 &&
    pr?.number === pilotNumber &&
    pr.state === 'open' &&
    pr.draft === false &&
    pr.user?.login === 'paulte' &&
    pr.base?.ref === 'main' &&
    pr.base.sha === main &&
    pr.base.repo?.full_name === repo &&
    pr.head?.repo?.full_name === repo &&
    pr.head.repo.fork === false &&
    pr.head.ref === branch &&
    pr.head.sha === head &&
    refHead === head &&
    mergeBase === main &&
    pr.changed_files === 1 &&
    files?.length === 1 &&
    files[0].filename === file &&
    files[0].status === 'added' &&
    sha.test(files[0].sha ?? '')
  )
}

async function api(path, options = {}) {
  const token = process.env.GH_TOKEN
  if (!token) throw Error('Missing job credential')
  const response = await fetch('https://api.github.com' + path, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      authorization: 'Bearer ' + token,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'x-github-api-version': '2026-03-10',
    },
  })
  if (!response.ok) throw Error('GitHub API request failed: ' + response.status)
  return (await response.text()) || '{}'
}

const root = '/repos/' + repo
const get = async (path) => JSON.parse(await api(root + path))

async function snapshot(read, head, policy) {
  const [pr, files, main, current, comparison] = await Promise.all([
    read(`/pulls/${pilotNumber}`),
    read(`/pulls/${pilotNumber}/files?per_page=2`),
    read('/git/ref/heads/main'),
    read('/git/ref/heads/' + branch),
    read('/compare/' + policy + '...' + head + '?per_page=1'),
  ])
  return {
    pr,
    files,
    main: main.object?.sha,
    refHead: current.object?.sha,
    mergeBase: comparison.merge_base_commit?.sha,
  }
}

async function inspect(head, policy) {
  if (!sha.test(head ?? '') || !sha.test(policy ?? '')) return
  const evidence = await snapshot(get, head, policy)
  if (evidence.main !== policy || !pilotEligible({ ...evidence, head })) return
  return inspectBlob(get, evidence, head, policy)
}

async function inspectBlob(read, { pr, files }, head, policy, prior) {
  const commit = await read('/git/commits/' + head)
  if (
    prior !== undefined &&
    (commit.sha !== head ||
      commit.parents?.length !== 1 ||
      commit.parents[0].sha !== prior)
  )
    return
  const docs = (await read('/git/trees/' + commit.tree.sha)).tree?.find(
    (entry) => entry.path === 'docs' && entry.type === 'tree',
  )
  if (!docs) return
  const entry = (await read('/git/trees/' + docs.sha)).tree?.find(
    (item) => 'docs/' + item.path === file,
  )
  if (
    entry?.mode !== '100644' ||
    entry.type !== 'blob' ||
    entry.sha !== files[0].sha
  )
    return
  const blob = await read('/git/blobs/' + entry.sha)
  if (
    blob.encoding !== 'base64' ||
    !Number.isSafeInteger(blob.size) ||
    blob.size > 4096
  )
    return
  const bytes = Buffer.from(blob.content, 'base64')
  const content = new TextDecoder('utf-8', {
    fatal: true,
    ignoreBOM: true,
  }).decode(bytes)
  if (bytes.length !== blob.size || gitBlobSHA(content) !== entry.sha) return
  return {
    pr,
    eventHead: head,
    mainHead: policy,
    files: [
      { path: file, status: 'added', mode: '100644', blob: entry.sha, content },
    ],
  }
}

// PR metadata and its files can lag the successful Git write. Only known
// pre-write values are retryable, and none are acceptable for dispatch.
export async function awaitRepairedHead({
  prior,
  repaired,
  policy,
  read = get,
  sleep = delay,
}) {
  if (
    [prior, repaired, policy].some((value) => !sha.test(value ?? '')) ||
    prior === repaired
  )
    throw Error('Invalid repaired head; no dispatch')

  for (const wait of [0, 1000, 2000, 4000, 8000]) {
    if (wait) await sleep(wait)
    const evidence = await snapshot(read, repaired, policy)
    const { pr, files, main, refHead } = evidence
    const prHead = pr?.head?.sha
    const fileBlob = files?.[0]?.sha
    if (
      main !== policy ||
      ![prior, repaired].includes(prHead) ||
      ![prior, repaired].includes(refHead) ||
      ![originalBlob, formattedBlob].includes(fileBlob) ||
      !pilotEligible({
        ...evidence,
        pr: { ...pr, head: { ...pr.head, sha: repaired } },
        refHead: repaired,
        head: repaired,
      })
    )
      throw Error('Repair scope, policy or head changed; no dispatch')

    if (
      prHead !== repaired ||
      refHead !== repaired ||
      fileBlob !== formattedBlob
    )
      continue

    const verified = await inspectBlob(read, evidence, repaired, policy, prior)
    if (verified?.files[0].blob !== formattedBlob)
      throw Error('Repaired commit or blob does not match; no dispatch')

    // Recheck the refs after the immutable-object reads. Verify also checks
    // GITHUB_SHA against the supplied repair SHA to cover a dispatch-time race.
    const [mainRef, branchRef] = await Promise.all([
      read('/git/ref/heads/main'),
      read('/git/ref/heads/' + branch),
    ])
    if (mainRef.object?.sha !== policy || branchRef.object?.sha !== repaired)
      throw Error('Policy or branch moved before dispatch; no dispatch')
    return
  }

  throw Error('GitHub did not confirm the repaired head in time; no dispatch')
}

async function repair() {
  const input = await inspect(process.env.EVENT_HEAD, process.env.POLICY_SHA)
  if (input) process.stdout.write(JSON.stringify(input))
}

async function plan() {
  const { formatSource } = await import('./style.mjs')
  const input = (await readFile(process.argv[3], 'utf8')).trim()
  if (!input) return
  const result = await planPRRepair(JSON.parse(input), formatSource)
  if (result.status === 'blocked') throw Error(result.reason)
  if (result.status === 'repair') {
    process.stdout.write(
      'repair=' + Buffer.from(JSON.stringify(result)).toString('base64') + '\n',
    )
  }
}

async function publish() {
  const raw = process.env.REPAIR
  if (!raw || raw.length > 16000) throw Error('Invalid repair envelope')
  const proposed = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))
  const prior = proposed.expectedHead
  const policy = process.env.POLICY_SHA
  const input = await inspect(prior, policy)
  const [edit] = proposed.edits ?? []
  if (
    !input ||
    proposed.status !== 'repair' ||
    proposed.pullRequest !== pilotNumber ||
    proposed.branch !== branch ||
    proposed.expectedMain !== policy ||
    proposed.edits.length !== 1 ||
    edit?.path !== file ||
    edit.mode !== '100644' ||
    input.files[0].blob !== edit.beforeBlob ||
    edit.beforeBlob !== originalBlob ||
    typeof edit.content !== 'string' ||
    Buffer.byteLength(edit.content) > 4096 ||
    /[\0\uD800-\uDFFF]/u.test(edit.content) ||
    gitBlobSHA(edit.content) !== formattedBlob
  )
    throw Error('Ref or repair evidence changed; no write performed')

  const response = JSON.parse(
    await api('/graphql', {
      method: 'POST',
      body: JSON.stringify({
        query:
          'mutation ($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }',
        variables: {
          input: {
            branch: { repositoryNameWithOwner: repo, branchName: branch },
            expectedHeadOid: prior,
            message: { headline: 'style: apply pinned formatting to pilot' },
            fileChanges: {
              additions: [
                {
                  path: file,
                  contents: Buffer.from(edit.content).toString('base64'),
                },
              ],
            },
          },
        },
      }),
    }),
  )
  const repaired = response.data?.createCommitOnBranch?.commit?.oid
  if (!sha.test(repaired ?? ''))
    throw Error('Repair commit rejected; no dispatch')
  await awaitRepairedHead({ prior, repaired, policy })
  process.stdout.write(
    'Committed formatting fix; awaiting ordinary PR Verify for ' +
      repaired +
      '\n',
  )
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    if (process.env.GITHUB_REPOSITORY !== repo)
      throw Error('Unexpected repository')
    if (
      !/^[1-9][0-9]*$/.test(process.env.PILOT_PR ?? '') ||
      !Number.isSafeInteger(pilotNumber)
    )
      throw Error('Missing or invalid pilot PR number')
    const command = { read: repair, plan, publish }[process.argv[2]]
    if (
      !command ||
      (process.argv[2] === 'publish' &&
        process.env.GITHUB_REF !== 'refs/heads/main')
    ) {
      throw Error('Unexpected pilot entry point')
    }
    await command()
  } catch (error) {
    // Do not echo response bodies, diffs, or file contents.
    console.error('Formatter pilot stopped: ' + error.message)
    process.exitCode = 1
  }
}
