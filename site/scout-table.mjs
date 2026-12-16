import { defaultTreeAdapter, parseFragment } from 'parse5'
import {
  hasTable,
  maxInput,
  maxCells,
  maxNodes,
  maxColumns,
  maxField,
  maxHeaderRows,
  tooLarge,
} from './input-limits.mjs'

export class InputError extends Error {}

const ignored = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'template',
  'svg',
  'math',
  'noscript',
  'form',
  'select',
  'button',
  'textarea',
])
const required = ['Name', 'Role', 'Number', 'Start Date']
const labelKey = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase()
const attr = (node, name) =>
  node.attrs?.find((item) => item.name === name && !item.namespace)?.value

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
  let length = 0
  walk(
    cell,
    (node) => {
      const value =
        node.nodeName === '#text'
          ? node.value
          : node.tagName === 'br'
            ? '\n'
            : ''
      length += value.length
      if (length > maxField)
        throw new InputError(
          'A cell contains too much text. Copy a smaller selection.',
        )
      if (value) pieces.push(value)
    },
    (node) => ignored.has(node.tagName) || attr(node, 'hidden') !== undefined,
  )
  return pieces.join('')
}

const children = (node, names) =>
  (node?.childNodes ?? []).filter((child) => names.includes(child.tagName))
const cells = (row) => children(row, ['th', 'td'])
const merged = (cell) =>
  cell.attrs.some(
    ({ name, value }) =>
      (name === 'rowspan' || name === 'colspan') && value.trim() !== '1',
  )

function span(cell, key, max) {
  const value = (attr(cell, key) ?? '1').trim()
  if (!/^[1-9]\d*$/.test(value) || Number(value) > max)
    throw new InputError(
      'The table has an invalid or oversized column header span.',
    )
  return Number(value)
}

function* expandedHeadings(rows) {
  const grid = []
  for (const [i, row] of rows.entries()) {
    const line = (grid[i] ??= [])
    let col = 0
    for (const cell of cells(row)) {
      while (line[col]) col++
      const wide = span(cell, 'colspan', maxColumns)
      const tall = span(cell, 'rowspan', maxHeaderRows)
      if (col + wide > maxColumns)
        throw new InputError('The table has too many columns.')
      if (i + tall > rows.length)
        throw new InputError('A header span extends beyond the header section.')
      for (let r = i; r < i + tall; r++) {
        for (let c = col; c < col + wide; c++) {
          const result = (grid[r] ??= [])
          if (result[c])
            throw new InputError('The column header spans overlap.')
          result[c] = cell
        }
      }
      col += wide
    }
    yield line
  }
}

export function parseScoutTable(input) {
  if (typeof input !== 'string')
    throw new InputError('Paste the Scouts table as text.')
  if (input.length > maxInput) throw new InputError(tooLarge)
  if (!input.trim())
    throw new InputError(
      'Choose Copy to Clipboard on scouts.org.uk, then paste the table here.',
    )
  if (!hasTable(input))
    throw new InputError(
      'No HTML table found. Use Copy to Clipboard on scouts.org.uk and paste directly here.',
    )
  if (input.includes('\u0000'))
    throw new InputError('The paste contains an unsupported control character.')
  let actualCells = 0
  let operations = 0
  const budget = () => {
    if (++operations > maxNodes)
      throw new InputError(
        'This paste is too complex. Copy a smaller selection.',
      )
  }
  const adapter = {
    ...defaultTreeAdapter,
    createElement(tagName, namespaceURI, attrs) {
      if ((tagName === 'td' || tagName === 'th') && ++actualCells > maxCells)
        throw new InputError(
          'This table has too many cells. Copy a smaller selection and try again.',
        )
      budget()
      if (attrs.length > 128)
        throw new InputError(
          'This paste contains too much formatting. Copy the table directly from scouts.org.uk.',
        )
      return defaultTreeAdapter.createElement(tagName, namespaceURI, attrs)
    },
    createCommentNode(...args) {
      budget()
      return defaultTreeAdapter.createCommentNode(...args)
    },
    insertText(...args) {
      budget()
      return defaultTreeAdapter.insertText(...args)
    },
    insertTextBefore(...args) {
      budget()
      return defaultTreeAdapter.insertTextBefore(...args)
    },
  }
  const tables = []
  walk(parseFragment(input, { treeAdapter: adapter }), (node) => {
    if (node.tagName === 'table') tables.push(node)
  })
  if (tables.length !== 1)
    throw new InputError('Paste one Scouts table at a time.')
  const table = tables[0]
  const head = children(children(table, ['thead'])[0], ['tr'])
  const body = children(table, ['tbody']).flatMap((part) =>
    children(part, ['tr']),
  )
  if (head.length > maxHeaderRows)
    throw new InputError('This table has too many header rows.')
  const candidates = head.length
    ? expandedHeadings(head)
    : body.slice(0, maxHeaderRows).map(cells)
  let header,
    labels,
    headerIndex = -1,
    index = -1
  let closest = required
  for (const fields of candidates) {
    index++
    if (!head.length && fields.length > maxColumns)
      throw new InputError('The table has too many columns.')
    const names = Array.from(fields, (field) => (field ? cellText(field) : ''))
    if (names.some((name) => /[\u202A-\u202E\u2066-\u2069]/.test(name)))
      throw new InputError(
        'A column heading contains an unsupported control character.',
      )
    const keys = names.map(labelKey)
    const missing = required.filter((field) => !keys.includes(labelKey(field)))
    if (missing.length < closest.length) closest = missing
    if (!missing.length) {
      header = names
      labels = keys
      headerIndex = index
      if (!head.length) {
        if (fields.some(merged))
          throw new InputError('Column headings must occupy separate cells.')
        break
      }
    }
  }
  if (!header)
    throw new InputError(
      'Your pasted report is missing required information. Missing column(s): ' +
        closest.join(', ') +
        '. On scouts.org.uk, check that all seven options listed above are selected. Click Run Report again, then copy and paste the whole table.',
    )
  if (labels.some((label) => !label) || new Set(labels).size !== labels.length)
    throw new InputError(
      'The column headers contain a blank or duplicate name.',
    )
  if (!head.length) body.splice(0, headerIndex + 1)
  if (!body.length) throw new InputError('The table has no data rows.')
  const width = header.length
  return [
    header,
    ...body.map((entry, i) => {
      const row = cells(entry)
      if (row.length !== width || row.some(merged))
        throw new InputError(
          'Data row ' +
            (i + 1) +
            ' does not match the column headers (expected ' +
            width +
            ' separate cells).',
        )
      return row.map(cellText)
    }),
  ]
}
