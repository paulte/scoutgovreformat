import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseScoutTable } from '../site/scout-table.mjs'

const grouped = readFileSync(
  new URL('./fixtures/scouts-grouped-header-synthetic.html', import.meta.url),
  'utf8',
)

test('INSPECT-2/3 identifies the 36 real columns after the Scouts group banner', () => {
  const [header, row, ...rest] = parseScoutTable(grouped)
  assert.equal(header.length, 36)
  assert.deepEqual(header.slice(0, 8), [
    'Name',
    'Role',
    'Unit',
    'Team',
    'Number',
    'Email',
    'Status',
    'Start Date',
  ])
  assert.equal(header.at(-1), 'DBS Status')
  assert.equal(rest.length, 0)
  assert.equal(row[0], 'Example Volunteer')
  assert.equal(row[4], '000007')
  assert.equal(row[35], '')
})

test('INSPECT-2/3 accepts a leading banner without a thead and retains the first data row', () => {
  const row =
    '<tr><td> Pat </td><td>Team Member</td><td>007</td><td>01/12/2026</td></tr>'
  const banner = '<tr><td colspan="4">Report</td></tr>'
  const head =
    '<tr><td>NAME</td><td>Role</td><td>Number</td><td>Start   Date</td></tr>'
  const [header, ...rows] = parseScoutTable(
    '<table>' + banner + head + row + row + '</table>',
  )
  assert.equal(header[3], 'Start   Date')
  assert.equal(rows.length, 2)
  assert.equal(rows[0][0], ' Pat ')
})

test('INSPECT-2/3 explains missing columns, duplicate headers, empty results and row widths', () => {
  assert.throws(() => parseScoutTable(grouped.replace('>Number<', '>Wrong<')), {
    message:
      'Your pasted report is missing required information. Missing column(s): Number. On scouts.org.uk, check that all seven options listed above are selected. Click Run Report again, then copy and paste the whole table.',
  })
  assert.throws(
    () =>
      parseScoutTable(
        grouped.replace('>Number<', '>Wrong<').replace('>Role<', '>Other<'),
      ),
    /Missing column\(s\): Role, Number\./,
  )
  assert.throws(
    () => parseScoutTable(grouped.replace('>Email<', '>name<')),
    /blank or duplicate/,
  )
  assert.throws(
    () =>
      parseScoutTable(
        grouped.replace(/<tbody>.*<\/tbody>/s, '<tbody></tbody>'),
      ),
    /no data rows/,
  )
  assert.throws(
    () => parseScoutTable(grouped.replace('<td>105</td>', '')),
    /Data row 1.*36 separate cells/,
  )
})

test('INSPECT-1 describes automatic clipboard inspection without a second button', () => {
  const html = readFileSync(
    new URL('../site/index.html', import.meta.url),
    'utf8',
  )
  assert.match(html, /checks the data and shows your timeline automatically/)
  assert.doesNotMatch(html, /<button[^>]+id="inspect"/)
  assert.match(
    html,
    /<textarea id="paste" aria-describedby="paste-instructions paste-privacy"/,
  )
})

test('INSPECT-3 counts genuine cells even in one malformed oversized row', () => {
  const oversized = grouped.replace('<td>105</td>', '<td></td>'.repeat(250000))
  assert.throws(() => parseScoutTable(oversized), /too many cells/)
})

test('SAFE-2 bounds text per field and rejects directional overrides in column headings', () => {
  assert.throws(
    () =>
      parseScoutTable(grouped.replace('Example Volunteer', 'x'.repeat(16385))),
    /cell contains too much text/,
  )
  assert.throws(
    () => parseScoutTable(grouped.replace('>Name<', '>Name\u202E<')),
    /unsupported control character/,
  )
})

test('SAFE-2 rejects a wide table even if it is syntactically valid', () => {
  const fields = [
    'Number',
    'Name',
    'Role',
    'Start Date',
    ...Array.from({ length: 97 }, (_, i) => 'Other ' + i),
  ]
  const header = fields.map((n) => '<th>' + n + '</th>').join('')
  const row = fields.map(() => '<td>fixture</td>').join('')
  assert.throws(
    () =>
      parseScoutTable(
        '<table><tr>' + header + '</tr><tr>' + row + '</tr></table>',
      ),
    /too many columns/,
  )
})

test('INSPECT-2 keeps a column heading carried down by rowspan', () => {
  const html =
    '<table><thead><tr><th rowspan="2">Name</th><th colspan="3">Membership</th></tr>' +
    '<tr><th>Role</th><th>Number</th><th>Start Date</th></tr></thead>' +
    '<tbody><tr><td>Example Volunteer</td><td>Team Member</td><td>007</td><td>01/12/2026</td></tr></tbody></table>'
  assert.deepEqual(parseScoutTable(html), [
    ['Name', 'Role', 'Number', 'Start Date'],
    ['Example Volunteer', 'Team Member', '007', '01/12/2026'],
  ])
})

test('INSPECT-2/3 accepts a copy annotation and plain caption beside the rows', () => {
  const html = `<table>
    <tr><td>Name</td><td>Role</td><td>Number</td><td>Start Date</td></tr>
    Report generated in December
    <!-- End of report heading -->
    <tr><td>Example Volunteer</td><td>Member</td><td>007</td><td>01/12/2026</td></tr>
    </table>`
  assert.deepEqual(parseScoutTable(html), [
    ['Name', 'Role', 'Number', 'Start Date'],
    ['Example Volunteer', 'Member', '007', '01/12/2026'],
  ])
})

test('INSPECT-3 rejects a header cell that continues beyond the header', () => {
  const html = `<table>
    <thead><tr><th rowspan="2">Name</th><th>Role</th><th>Number</th><th>Start Date</th></tr></thead>
    <tbody><tr><td>Example Volunteer</td><td>Member</td><td>007</td><td>01/12/2026</td></tr></tbody>
    </table>`
  assert.throws(() => parseScoutTable(html), {
    message: 'A header span extends beyond the header section.',
  })
})

test('INSPECT-3 refuses non-text paste input with a recoverable message', () => {
  assert.throws(() => parseScoutTable(null), {
    message: 'Paste the Scouts table as text.',
  })
})
