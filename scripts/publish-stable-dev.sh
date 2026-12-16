#!/bin/sh
set -eu

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "Deployment environment credentials are missing." >&2
  exit 1
fi
export PROJECT=scoutgovernance-dev
hostname=$(node scripts/check-pages-target.mjs)
test "$hostname" = scoutgovernance-dev.pages.dev
node scripts/check-stable-dev-release.mjs --current
exec ./tools/pages-publish/node_modules/.bin/wrangler pages deploy dist/release --project-name "$PROJECT" --branch main
