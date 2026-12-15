// Clipboard HTML is parsed as detached template content. Never insert any of
// its nodes into the page; only strings from cells go into the preview/export.
const ignored = new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','TEMPLATE','SVG','MATH','NOSCRIPT'])
const maxInput = 12 * 1024 * 1024
const maxCells = 250000

export function hasTable(value) {
  return /<table(?=[\s>])/i.test(value)
}

function cellText(cell) {
  const pieces = []
  const pending = Array.from(cell.childNodes).reverse()
  while (pending.length) {
    const node = pending.pop()
    if (node.nodeType === 3) pieces.push(node.data)
    if (node.nodeType !== 1) continue
    if (ignored.has(node.tagName.toUpperCase())) continue
    if (node.tagName === 'BR') pieces.push('\n')
    for (let i = node.childNodes.length - 1; i >= 0; i--) pending.push(node.childNodes[i])
  }
  return pieces.join('')
}

export function parseScoutTable(input) {
  if (input.length > maxInput) throw Error('This paste is too large. Copy a smaller selection from scouts.org.uk and try again.')
  if (!input.trim()) throw Error('Choose Copy to Clipboard on scouts.org.uk, then paste the table here.')
  if (!hasTable(input)) throw Error('No HTML table found. Use Copy to Clipboard on scouts.org.uk and paste directly here.')
  const template = document.createElement('template')
  template.innerHTML = input
  const tables = template.content.querySelectorAll('table')
  if (tables.length !== 1) throw Error('Paste one Scouts table at a time.')
  const table = tables[0]
  const head = table.tHead?.rows
  const body = Array.from(table.tBodies).flatMap(part => Array.from(part.rows))
  const header = head?.length ? head[head.length - 1] : body.shift()
  if (!header?.cells.length || !Array.from(header.cells).every(cell=>cell.tagName==='TH'))
    throw Error('The table is missing its column headers. Copy the whole table and try again.')
  if (!body.length) throw Error('The table has no data rows.')
  const width = header.cells.length
  if (width * (body.length + 1) > maxCells)
    throw Error('This table has too many cells. Copy a smaller selection and try again.')
  return [header,...body].map((row,i) => {
    if (row.cells.length!==width || Array.from(row.cells).some(cell=>cell.colSpan!==1 || cell.rowSpan!==1))
      throw Error(i ? 'A data row does not match the column headers.' : 'The column headers must each occupy one cell.')
    return Array.from(row.cells,cellText)
  })
}
