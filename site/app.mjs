import {filterRows, project} from './table-view.mjs'
import {hasTable,maxInput,tooLarge} from './input-limits.mjs'
import {beginInspection} from './worker-client.mjs'

const el = id => document.getElementById(id)
const size = 50
let header, rows, matches, selected, start, pendingPaste, cancelInspection, snapshot
let oversizedPaste = false

function clear() {
  cancelInspection?.()
  cancelInspection = null
  oversizedPaste = false
  el('inspect').disabled = false
  header = rows = matches = selected = pendingPaste = snapshot = null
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
  if (input.length>maxInput || !input.trim()) {
    el('error').textContent = input.length>maxInput ? tooLarge :
      'Choose Copy to Clipboard on scouts.org.uk, then paste the table here.'
    return
  }
  el('inspect').disabled = true
  el('name').textContent = 'Checking the pasted table…'
  try {
    cancelInspection = beginInspection(input,result => {
      cancelInspection = null
      el('inspect').disabled = false
      el('name').textContent = ''
      if (result.error) {
        el('error').textContent = result.error
        return
      }
      snapshot = result.snapshot
      header = snapshot.source.columns
      rows = snapshot.source.rows
      const people = snapshot.people.size
      const unlinked = snapshot.unlinked.length
      el('name').textContent = name+' validated: '+rows.length+' '+(rows.length===1?'row':'rows')+' and '+header.length+' columns. '+
        people+' '+(people===1?'person':'people')+' identified'+(unlinked?' · '+unlinked+' '+(unlinked===1?'row':'rows')+' without a number':'')+'.'
      el('columns').replaceChildren(...header.map((value,i) => {
        const label = document.createElement('label')
        const box = document.createElement('input')
        box.type = 'checkbox'
        box.checked = true
        label.append(box, value || 'Column '+(i+1))
        return label
      }))
      refresh()
      el('workspace').hidden = false
    })
  } catch {
    el('inspect').disabled = false
    el('name').textContent = ''
    el('error').textContent = 'The secure inspector could not start in this browser.'
  }
}

function refresh() {
  start = 0
  matches = filterRows(rows, el('query').value)
  selected = Array.from(el('columns').querySelectorAll('input'), (box,i) => box.checked ? i : -1)
    .filter(i => i >= 0)
  render()
}

function previewRows(data) {
  return project([header,...data], selected, el('trim').checked)
}

function render() {
  const empty = !selected.length
  const end = Math.min(start + size, matches.length)
  el('prev').disabled = !start || empty
  el('next').disabled = end >= matches.length || empty
  el('count').textContent = empty ? 'Select at least one column.' :
    `${matches.length ? start+1 : 0}–${end} of ${matches.length} matches · ${rows.length} rows`
  const table = document.querySelector('table')
  table.replaceChildren()
  if (empty) return
  for (const [index,row] of previewRows(matches.slice(start,end)).entries()) {
    const tr = table.insertRow()
    for (const value of row) {
      const cell = document.createElement(index ? 'td' : 'th')
      cell.dir = 'auto'
      cell.textContent = value
      tr.append(cell)
    }
  }
  table.parentElement.scrollTop = 0
}

el('paste').addEventListener('paste', event => {
  const clipboard = event.clipboardData
  if (!clipboard) return
  const html = clipboard.getData('text/html')
  event.preventDefault()
  clear()
  const input = html.length>maxInput || hasTable(html) ? html : clipboard.getData('text/plain')
  oversizedPaste = input.length>maxInput
  pendingPaste = oversizedPaste ? null : input
  if (pendingPaste || oversizedPaste) el('name').textContent = 'Paste received. Select Inspect pasted data to validate it.'
})
el('paste').addEventListener('input', () => {
  const text = el('paste').value
  clear()
  el('paste').value = text
})
el('inspect').onclick = () => {
  if (oversizedPaste) {
    clear()
    el('error').textContent = tooLarge
    return
  }
  load('Scouts table',pendingPaste ?? el('paste').value)
}
el('clear').onclick = clear
window.addEventListener('pagehide', clear)
window.addEventListener('pageshow', clear)
el('sample').onclick = () => load('Sample Scouts table', `
  <table><thead>
    <tr><th colspan="4">Membership</th><th colspan="2">Training</th></tr>
    <tr><th>Number</th><th>Name</th><th>Role</th><th>Start Date</th><th>Team</th><th>Safety</th></tr>
  </thead><tbody>
    <tr><td>007</td><td>Ada Reedmere</td><td>Team Member</td><td>11/06/2025</td><td>1st Bristol Scouts</td><td>Current</td></tr>
    <tr><td>008</td><td>Nico Thornward</td><td>Team Member</td><td>01/12/2026</td><td>1st Anytown Cubs</td><td>Pending</td></tr>
    <tr><td>009</td><td>Cleo Elmford</td><td>Team Leader</td><td>21/09/2024</td><td>1st Bristol Beavers</td><td></td></tr>
  </tbody></table>`)
el('query').oninput = el('columns').onchange = el('trim').onchange = refresh
el('prev').onclick = () => { start -= size; render() }
el('next').onclick = () => { start += size; render() }
