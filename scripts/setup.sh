#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node --input-type=module -e "import { checkRuntime } from './scripts/check-runtime.mjs'; checkRuntime()"
version=1.7.12
case "$(uname -s)-$(uname -m)" in
Darwin-x86_64)
  target=darwin_amd64
  digest=5b44c3bc2255115c9b69e30efc0fecdf498fdb63c5d58e17084fd5f16324c644
  ;;
Darwin-arm64)
  target=darwin_arm64
  digest=aba9ced2dee8d27fecca3dc7feb1a7f9a52caefa1eb46f3271ea66b6e0e6953f
  ;;
Linux-x86_64)
  target=linux_amd64
  digest=8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
  ;;
Linux-aarch64)
  target=linux_arm64
  digest=325e971b6ba9bfa504672e29be93c24981eeb1c07576d730e9f7c8805afff0c6
  ;;
*)
  echo 'Use macOS or Linux on x64 or arm64' >&2; exit 1
  ;;
esac
tmp=$(mktemp -d)
trap 'rm -f "$tmp/lint.tgz"; rmdir "$tmp"' EXIT
curl -fsSL --proto '=https' --retry 2 --connect-timeout 20 --max-time 120 "https://github.com/rhysd/actionlint/releases/download/v$version/actionlint_${version}_$target.tar.gz" -o "$tmp/lint.tgz"
echo "$digest  $tmp/lint.tgz" | shasum -a 256 -c -
mkdir -p node_modules/.bin
tar -xzf "$tmp/lint.tgz" -C node_modules/.bin actionlint
playwright install --only-shell chromium
if [ "$(uname -s)" = Linux ] && [ "${GITHUB_ACTIONS:-}" = true ]; then
  playwright install --with-deps webkit
else
  playwright install webkit
fi
