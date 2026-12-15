import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, encode, filterRows, project } from '../site/csv.mjs'

test('CSV-1 preserve literal fields and round trip', () => {
  const rows = parse('\uFEFFid,name,note\r\n007,"Lee, Pat","a\nb ""x"""\n2,,')
  assert.deepEqual(rows, [['id','name','note'],['007','Lee, Pat','a\nb "x"'],['2','','']])
  assert.deepEqual(parse(encode(rows)), rows)
})
test('CSV-2 invalid input', () => {
  for (const input of ['', 'a,b\n1', 'a"b', '"a"x', '"a']) assert.throws(() => parse(input))
})
test('CSV-3 match any cell in order', () => {
  assert.deepEqual(filterRows([['1','Pat'],['2','Lee'],['PAT','3']], 'pa'), [['1','Pat'],['PAT','3']])
})
test('CSV-4 projection, optional trimming and CRLF', () => {
  const rows = parse('id,name\n007," Lee, Pat "')
  assert.equal(encode(project(rows,[0],true)), 'id\r\n007\r\n')
  assert.equal(encode(project(rows,[1],true)), 'name\r\n"Lee, Pat"\r\n')
  assert.equal(project(rows,[1],false)[1][0], ' Lee, Pat ')
  assert.throws(() => project(rows,[],false))
})
