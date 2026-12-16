import { pathToFileURL } from 'node:url'

const accountPattern = /^[0-9a-f]{32}$/
const projectPattern = /^[a-z0-9]([a-z0-9-]{0,56}[a-z0-9])?$/
const pagesHostPattern = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev$/

export async function checkTarget(
  { account, project, token },
  request = fetch,
) {
  if (
    !accountPattern.test(account ?? '') ||
    !projectPattern.test(project ?? '') ||
    !token
  )
    throw Error(
      'Protected Pages target credentials or project name are missing or invalid.',
    )
  const response = await request(
    'https://api.cloudflare.com/client/v4/accounts/' +
      account +
      '/pages/projects/' +
      project,
    { headers: { Authorization: 'Bearer ' + token }, redirect: 'error' },
  )
  if (!response.ok) throw Error('Cloudflare Pages project lookup failed.')
  const { success, result } = await response.json()
  if (
    success !== true ||
    result?.name !== project ||
    result.production_branch !== 'main' ||
    result.source ||
    !pagesHostPattern.test(result.subdomain ?? '')
  )
    throw Error(
      'Expected the configured Direct Upload Pages project with production branch main.',
    )
  return result.subdomain
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log(
      await checkTarget({
        account: process.env.CLOUDFLARE_ACCOUNT_ID,
        project: process.env.PROJECT,
        token: process.env.CLOUDFLARE_API_TOKEN,
      }),
    )
  } catch {
    console.error(
      'Could not confirm the configured Cloudflare Direct Upload project on main.',
    )
    process.exitCode = 1
  }
}
