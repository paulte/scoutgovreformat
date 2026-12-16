import { readFileSync } from 'node:fs'

const pin = new URL('../.nvmrc', import.meta.url)

export function assertRuntime(source, actual) {
  const expected = source.trim()
  if (!/^\d+\.\d+\.\d+$/.test(expected)) {
    throw new Error('Expected an exact Node version in .nvmrc.')
  }
  if (actual !== expected) {
    throw new Error(
      `Expected Node ${expected} from .nvmrc, found ${actual}. Run nvm install && nvm use, or select that exact version before setup.`,
    )
  }
}

export function checkRuntime() {
  assertRuntime(readFileSync(pin, 'utf8'), process.versions.node)
}
