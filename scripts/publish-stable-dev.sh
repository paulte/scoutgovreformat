#!/bin/sh
set -eu

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "Deployment environment credentials are missing." >&2
  exit 1
fi
export PROJECT=scoutgovernance-dev
hostname=$(node scripts/check-pages-target.mjs)
test "$hostname" = scoutgovernance-dev.pages.dev
upload_needed=$(node scripts/stable-dev-marker.mjs --upload-needed)
case "$upload_needed" in
no)
  echo "Exact Stable Dev release already hosted."; exit 0
  ;;
yes) ;;
*) exit 1 ;;
esac
node scripts/check-stable-dev-release.mjs --current
exec ./tools/pages-publish/node_modules/.bin/wrangler pages deploy dist/release --project-name "$PROJECT" --branch main
