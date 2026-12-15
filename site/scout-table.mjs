import {parseFragment} from 'parse5'

// Parse into ordinary JavaScript objects, not DOM nodes. Only cell text is
// returned to the app; the clipboard's elements and attributes stay inert.
const ignored = new Set(['script','style','iframe','object','embed','template','svg','math','noscript'])
const maxInput = 12 * 1024 * 1024
const maxCells = 250000

export function hasTable(value) {
  return /<table(?=[\s>])/i.test(value)
}

function walk(root, visit, prune = () => false) {
  const pending = [root]
  while (pending.length) {
    const node = pending.pop()
    if (prune(node)) continue
    visit(node)
    const children = node.childNodes ?? []
    for (let i = children.length - 1; i >= 0; i--) pending.push(children[i])
  }
}

function cellText(cell) {
  const pieces = []
  walk(cell, node => {
    if (node.nodeName === '#text') pieces.push(node.value)
    if (node.tagName === 'br') pieces.push('\n')
  }, node => ignored.has(node.tagName))
  return pieces.join('')
}

const children = (node, names) => (node?.childNodes ?? []).filter(child => names.includes(child.tagName))
const cells = row => children(row,['th','td'])
const merged = cell => cell.attrs.some(({name,value}) =>
  (name === 'rowspan' || name === 'colspan') && value.trim() !== '1')

export function parseScoutTable(input) {
  if (input.length > maxInput) throw Error('This paste is too large. Copy a smaller selection from scouts.org.uk and try again.')
  if (!input.trim()) throw Error('Choose Copy to Clipboard on scouts.org.uk, then paste the table here.')
  if (!hasTable(input)) throw Error('No HTML table found. Use Copy to Clipboard on scouts.org.uk and paste directly here.')
  const tables = []
  walk(parseFragment(input), node => { if (node.tagName === 'table') tables.push(node) })
  if (tables.length !== 1) throw Error('Paste one Scouts table at a time.')
  const table = tables[0]
  const head = children(children(table,['thead'])[0],['tr'])
  const body = children(table,['tbody']).flatMap(part => children(part,['tr']))
  const header = cells(head.length ? head.at(-1) : body.shift())
  if (!header.length || !header.every(cell=>cell.tagName==='th'))
    throw Error('The table is missing its column headers. Copy the whole table and try again.')
  if (!body.length) throw Error('The table has no data rows.')
  const width = header.length
  if (width * (body.length + 1) > maxCells)
    throw Error('This table has too many cells. Copy a smaller selection and try again.')
  return [header,...body.map(cells)].map((row,i) => {
    if (row.length!==width || row.some(merged))
      throw Error(i ? 'A data row does not match the column headers.' : 'The column headers must each occupy one cell.')
    return row.map(cellText)
  })
}
