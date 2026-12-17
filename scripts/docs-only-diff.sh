#!/usr/bin/env bash
# Stdout is exactly one boolean. Any missing or unfamiliar evidence runs full CI.
set -u
docs_only() {
  local mode=$1 base=$2 head=$3 paths metadata path
  [[ $base =~ ^[a-f0-9]{40}$ && $head =~ ^[a-f0-9]{40}$ ]] || return 1
  case $mode in
    pull_request) base=$(git merge-base "$base" "$head") || return 1 ;;
    push) git merge-base --is-ancestor "$base" "$head" || return 1 ;;
    *) return 1 ;;
  esac
  paths=$(mktemp) || return 1
  if ! git diff --raw --no-abbrev --no-renames --no-ext-diff -z "$base" "$head" -- >"$paths" ||
    [[ ! -s $paths ]]; then
    rm -f "$paths"
    return 1
  fi
  while IFS= read -r -d '' metadata; do
    if ! IFS= read -r -d '' path ||
      [[ ! $metadata =~ ^:(000000|100644)\ (000000|100644)\ [a-f0-9]{40}\ [a-f0-9]{40}\ ([AMD])$ ||
        $path != *.md || $path == .github/* ]]; then
      rm -f "$paths"
      return 1
    fi
  done <"$paths"
  rm -f "$paths"
}
if docs_only "${1:-}" "${2:-}" "${3:-}"; then
  echo true
else
  echo false
fi
