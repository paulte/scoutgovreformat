import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseScoutTable} from '../site/scout-table.mjs'

const grouped = readFileSync(new URL('./fixtures/scouts-grouped-header-synthetic.html',import.meta.url),'utf8')

test('INSPECT-2/3 identifies the 36 real columns after the Scouts group banner', () => {
  const [header,row,...rest] = parseScoutTable(grouped)
  assert.equal(header.length,36)
  assert.deepEqual(header.slice(0,8),['Name','Role','Unit','Team','Number','Email','Status','Start Date'])
  assert.equal(header.at(-1),'DBS Status')
  assert.equal(rest.length,0)
  assert.equal(row[0],'Example Volunteer')
  assert.equal(row[4],'000007')
  assert.equal(row[35],'')
})

test('INSPECT-2/3 accepts a leading banner without a thead and retains the first data row', () => {
  const row = '<tr><td> Pat </td><td>Team Member</td><td>007</td><td>01/12/2026</td></tr>'
  const banner = '<tr><td colspan="4">Report</td></tr>'
  const head = '<tr><td>NAME</td><td>Role</td><td>Number</td><td>Start   Date</td></tr>'
  const [header,...rows] = parseScoutTable('<table>'+banner+head+row+row+'</table>')
  assert.equal(header[3],'Start   Date')
  assert.equal(rows.length,2)
  assert.equal(rows[0][0],' Pat ')
})

test('INSPECT-2/3 explains missing columns, duplicate headers, empty results and row widths', () => {
  assert.throws(()=>parseScoutTable(grouped.replace('>Role<','>Wrong<')),/Missing: Role/)
  assert.throws(()=>parseScoutTable(grouped.replace('>Email<','>name<')),/blank or duplicate/)
  assert.throws(()=>parseScoutTable(grouped.replace(/<tbody>.*<\/tbody>/s,'<tbody></tbody>')),/no data rows/)
  assert.throws(()=>parseScoutTable(grouped.replace('<td>105</td>','')),/Data row 1.*36 separate cells/)
})

test('INSPECT-1 offers the requested button label', () => {
  const html=readFileSync(new URL('../site/index.html',import.meta.url),'utf8')
  assert.match(html, /<button[^>]+id="inspect"[^>]*>Inspect pasted data<\/button>/)
})

test('INSPECT-3 counts genuine cells even in one malformed oversized row', () => {
  const oversized = grouped.replace('<td>105</td>', '<td></td>'.repeat(250000))
  assert.throws(()=>parseScoutTable(oversized), /too many cells/)
})
