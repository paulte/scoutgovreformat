#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"
existing=$(git config --get core.hooksPath || true)
case "$existing" in
.githooks)
  echo 'Scout hooks already enabled.'; exit 0
  ;;
'') ;;
*)
  echo 'Existing core.hooksPath left unchanged; chain .githooks/pre-commit manually.' >&2; exit 1
  ;;
esac
legacy=$(git rev-parse --git-path hooks)
# core.hooksPath replaces all hooks, not just pre-commit.
for path in "$legacy"/*; do
  [ -e "$path" ] || [ -L "$path" ] || continue
  case "$path" in
  *.sample) ;;
  *)
    echo 'Existing Git hooks left unchanged; chain .githooks/pre-commit manually.' >&2; exit 1
    ;;
  esac
done
git config --local core.hooksPath .githooks
echo 'Enabled repository-local Scout Git hooks.'
