import {parse, encode, filterRows, project} from './csv.mjs'

const el = id => document.getElementById(id)
const size = 50
let header, rows, matches, selected, start

function clear() {
  header = rows = matches = selected = null
  el('workspace').hidden = true
  el('paste').value = el('query').value = ''
  el('error').textContent = el('name').textContent = ''
  el('columns').replaceChildren()
  document.querySelector('table').replaceChildren()
  el('count').textContent = ''
  el('trim').checked = false
}

function load(name, input) {
  clear()
  el('name').textContent = name
  try {
    if (!input.trim()) throw Error('Paste CSV data first.')
    ;[header, ...rows] = parse(input)
    el('query').value = ''
    el('trim').checked = false
    el('columns').replaceChildren(...header.map((value,i) => {
      const label = document.createElement('label')
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = true
      label.append(box, value || `Column ${i+1}`)
      return label
    }))
    refresh()
    el('workspace').hidden = false
  } catch (error) {
    el('error').textContent = error.message
  }
}

function refresh() {
  start = 0
  matches = filterRows(rows, el('query').value)
  selected = Array.from(el('columns').querySelectorAll('input'), (box,i) => box.checked ? i : -1)
    .filter(i => i >= 0)
  render()
}

function output(data) {
  return project([header,...data], selected, el('trim').checked)
}

function render() {
  const empty = !selected.length
  const end = Math.min(start + size, matches.length)
  el('save').disabled = empty
  el('prev').disabled = !start || empty
  el('next').disabled = end >= matches.length || empty
  el('count').textContent = empty ? 'Select at least one column.' :
    `${matches.length ? start+1 : 0}–${end} of ${matches.length} matches · ${rows.length} rows`
  const table = document.querySelector('table')
  table.replaceChildren()
  if (empty) return
  for (const [index,row] of output(matches.slice(start,end)).entries()) {
    const tr = table.insertRow()
    for (const value of row) {
      const cell = document.createElement(index ? 'td' : 'th')
      cell.textContent = value
      tr.append(cell)
    }
  }
  table.parentElement.scrollTop = 0
}

el('inspect').onclick = () => load('Pasted CSV', el('paste').value)
el('clear').onclick = clear
window.addEventListener('pagehide', clear)
window.addEventListener('pageshow', clear)
el('sample').onclick = () => load('Sample inventory', 'SKU,Item,Location,Units\n007,"Notebook, A5", Bristol ,42\n008,Pencil,Leeds,17\n009,Folder,Bristol,21')
el('query').oninput = el('columns').onchange = el('trim').onchange = refresh
el('prev').onclick = () => { start -= size; render() }
el('next').onclick = () => { start += size; render() }
el('save').onclick = () => {
  const link = document.createElement('a')
  link.download = 'filtered.csv'
  link.href = URL.createObjectURL(new Blob([encode(output(matches))], {type:'text/csv;charset=utf-8'}))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
