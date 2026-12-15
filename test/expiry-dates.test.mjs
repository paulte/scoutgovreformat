import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { compareExpiryDate } from '../site/expiry-dates.mjs'

test('DATE-1 compares explicit dates without assigning a status', () => {
  for (const [expiry, asOf, relation] of [
    ['2028-02-29', '2028-02-28', 'before-expiry'],
    ['2028-02-29', '2028-02-29', 'on-expiry'],
    ['2028-02-29', '2028-03-01', 'after-expiry'],
    ['2027-12-31', '2028-01-01', 'after-expiry'],
    ['0001-01-01', '9999-12-31', 'after-expiry'],
    ['2000-02-29', '2400-02-29', 'after-expiry'],
  ]) {
    assert.deepEqual(compareExpiryDate(expiry, asOf), { relation, issues: [] })
  }
})

test('DATE-2 rejects invalid inputs and never defaults the as-of date', () => {
  const valid = '2028-02-29'
  for (const missing of [null, undefined, '']) {
    assert.deepEqual(compareExpiryDate(missing, missing), {
      relation: 'unknown',
      issues: ['missing-expiry', 'missing-as-of'],
    })
  }
  assert.deepEqual(compareExpiryDate(valid), {
    relation: 'unknown',
    issues: ['missing-as-of'],
  })
  for (const invalid of [
    '0000-01-01',
    '1900-02-29',
    '2100-02-29',
    '2027-02-29',
    '2028-04-31',
    '2028-00-01',
    '2028-13-01',
    '2028-01-00',
    '2028-01-32',
    '2028-2-29',
    '29/02/2028',
    '2028-02-29T00:00:00Z',
    '2028-02-29\n',
    ' ',
    'undefined',
    20280229,
    new Date('2028-02-29T00:00:00Z'),
  ]) {
    assert.deepEqual(compareExpiryDate(invalid, valid), {
      relation: 'unknown',
      issues: ['invalid-expiry'],
    })
    assert.deepEqual(compareExpiryDate(valid, invalid), {
      relation: 'unknown',
      issues: ['invalid-as-of'],
    })
  }
})

test('DATE-3 comparisons do not use the clock or the host time zone', () => {
  const url = new URL('../site/expiry-dates.mjs', import.meta.url).href
  const script = `
    const forbidden = () => { throw Error('read ambient clock') }
    globalThis.Date = new Proxy(Date, {
      apply: forbidden,
      construct: forbidden,
      get: forbidden,
    })
    const { compareExpiryDate } = await import(${JSON.stringify(url)})
    console.log(JSON.stringify(compareExpiryDate('2028-02-29', '2028-03-01')))
  `
  for (const TZ of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
    const result = execFileSync(
      process.execPath,
      ['--input-type=module', '--eval', script],
      {
        env: { ...process.env, TZ },
        encoding: 'utf8',
      },
    )
    assert.deepEqual(JSON.parse(result), {
      relation: 'after-expiry',
      issues: [],
    })
  }
})
