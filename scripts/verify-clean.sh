#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node --input-type=module -e "import { checkRuntime } from './scripts/check-runtime.mjs'; checkRuntime()"
npm ci --ignore-scripts
npm run setup
npm test
