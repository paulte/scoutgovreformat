export function parse(input) {
  const text = input.replace(/^\uFEFF/, '')
  const rows = []
  let row = [], value = '', quoted = false, closed = false
  function field() {
    row.push(value)
    value = ''
    closed = false
  }
  function record() {
    field()
    if (rows.length && row.length !== rows[0].length)
      throw Error(`Record ${rows.length + 1} has ${row.length} fields. Expected ${rows[0].length}.`)
    rows.push(row)
    row = []
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch !== '"') value += ch
      else if (text[i+1] === '"') { value += '"'; i++ }
      else { quoted = false; closed = true }
    } else if (ch === ',') field()
    else if (ch === '\r' || ch === '\n') {
      record()
      if (ch === '\r' && text[i+1] === '\n') i++
    } else if (closed || (ch === '"' && value)) {
      throw Error(`Invalid quoting in record ${rows.length + 1}.`)
    } else if (ch === '"') quoted = true
    else value += ch
  }
  if (quoted) throw Error('Unclosed quoted field.')
  if (row.length || value || closed) record()
  if (!rows.length) throw Error('The file is empty.')
  return rows
}

export function filterRows(rows, query) {
  const term = query.toLowerCase()
  return term ? rows.filter(row => row.some(v => v.toLowerCase().includes(term))) : rows
}

export function project(rows, columns, trim) {
  if (!columns.length) throw Error('Select at least one column.')
  return rows.map(row => columns.map(i => trim ? row[i].trim() : row[i]))
}

export function encode(rows) {
  const quote = v => /[",\r\n]/.test(v) ? '"' + v.replaceAll('"','""') + '"' : v
  return rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n'
}
