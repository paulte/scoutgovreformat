import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('NAME-1 readme, browser title and app header use the project name', () => {
  const html = readFileSync('site/index.html', 'utf8')
  assert.match(readFileSync('README.md', 'utf8'), /^# scoutgovernanceweb\r?\n/)
  assert.match(html, /<title>scoutgovernanceweb<\/title>/)
  assert.match(html, /<header><b>[^<]*scoutgovernanceweb<\/b>/)
})
