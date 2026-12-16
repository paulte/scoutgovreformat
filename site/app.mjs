import { renderObservation } from './model-inspector.mjs'
import { filterRows, project } from './table-view.mjs'
import { hasTable, maxInput, tooLarge } from './input-limits.mjs'
import { beginInspection } from './worker-client.mjs'

const el = (id) => document.getElementById(id)
const size = 50
let header,
  rows,
  matches,
  selected,
  start,
  pendingPaste,
  cancelInspection,
  snapshot
let oversizedPaste = false

const panel = el('debug-panel')
const log = el('debug-log')
const toggle = el('debug-toggle')
let debugSession = 0
function info(message) {
  if (panel.hidden) return
  const line = document.createElement('li')
  line.textContent = new Date().toISOString() + ' INFO ' + message
  if (log.childElementCount >= 50) log.firstElementChild.remove()
  log.append(line)
  log.scrollTop = log.scrollHeight
}

function setDebug(enabled) {
  debugSession += 1
  panel.hidden = !enabled
  toggle.setAttribute('aria-expanded', String(enabled))
  toggle.textContent = enabled ? 'Disable debug' : 'Enable debug'
  log.replaceChildren()
  if (enabled) info('Debug enabled.')
}
toggle.onclick = () => setDebug(panel.hidden)

const structure = el('structure')
const rowInput = el('source-row')
let nextRole, nextIssue

function showRow(id) {
  if (!snapshot || !structure.open) return
  rowInput.value = String(id)
  const navigation = renderObservation(snapshot, id, el('observation'))
  nextRole = navigation.nextRole
  nextIssue = navigation.nextIssue
  el('same-person').disabled = !nextRole
  el('next-problem').disabled = !nextIssue
}

function clearObservation() {
  el('observation').replaceChildren()
  nextRole = nextIssue = null
}

structure.ontoggle = () => {
  if (structure.open && snapshot) {
    rowInput.max = String(rows.length)
    el('row-total').textContent =
      'of ' + rows.length + ' · ' + snapshot.issues.length + ' issues in table'
    showRow(1)
  } else clearObservation()
}
el('show-row').onclick = () => {
  if (rowInput.reportValidity()) showRow(rowInput.valueAsNumber)
}
rowInput.onkeydown = (event) => {
  if (event.key === 'Enter') el('show-row').click()
}
el('same-person').onclick = () => {
  if (nextRole) showRow(nextRole)
}
el('next-problem').onclick = () => {
  if (nextIssue) showRow(nextIssue)
}

function resetData() {
  structure.open = false
  clearObservation()
  rowInput.value = '1'
  rowInput.removeAttribute('max')
  el('row-total').textContent = ''
  if (cancelInspection) info('Previous inspection cancelled.')
  cancelInspection?.()
  cancelInspection = null
  oversizedPaste = false
  el('inspect').removeAttribute('aria-disabled')
  header = rows = matches = selected = pendingPaste = snapshot = null
  el('workspace').hidden = true
  el('paste').value = el('query').value = ''
  el('error').textContent = el('name').textContent = ''
  el('columns').replaceChildren()
  document.querySelector('table').replaceChildren()
  el('count').textContent = ''
  el('trim').checked = false
}

function showSummary(summary) {
  const count = (value) =>
    value === null ? 'Not supplied or ambiguous' : String(value)
  info(
    'Import summary: ' +
      summary.rows +
      ' appointment rows · ' +
      summary.people +
      ' unique people · ' +
      summary.pairs +
      ' unique person–role pairs · ' +
      summary.unlinked +
      ' unlinked rows.',
  )
  info(
    'Units: ' +
      count(summary.units) +
      ' · Scoped teams: ' +
      count(summary.teams) +
      ' · Groups: ' +
      count(summary.groups) +
      ' · Districts: ' +
      count(summary.districts) +
      '.',
  )
  if (summary.unscopedTeams || summary.unscopedGroups) {
    info(
      'Not counted without a parent field: ' +
        summary.unscopedTeams +
        ' team rows · ' +
        summary.unscopedGroups +
        ' group rows.',
    )
  }
  for (const role of summary.roles) {
    info(
      'Role ' +
        role.label +
        ': ' +
        role.people +
        ' unique people · ' +
        role.appointments +
        ' appointment rows.',
    )
  }
  if (summary.omittedRoles)
    info(summary.omittedRoles + ' additional role categories not listed.')
}

function load(name, input) {
  resetData()
  const session = debugSession
  const currentDebug = () => !panel.hidden && session === debugSession
  const progress = panel.hidden
    ? undefined
    : ({ rows, people, pairs, name }) => {
        if (currentDebug()) {
          const label = name ? ' · Last row name: ' + name : ''
          info(
            'Processing row ' +
              rows +
              ' (provisional) · ' +
              people +
              ' unique people · ' +
              pairs +
              ' unique person–role pairs' +
              label +
              '.',
          )
        }
      }
  info('Inspection requested.')
  if (input.length > maxInput || !input.trim()) {
    log.replaceChildren()
    info('Input rejected by the size or empty input check.')
    el('error').textContent =
      input.length > maxInput
        ? tooLarge
        : 'Choose Copy to Clipboard on scouts.org.uk, then paste the table here.'
    return
  }
  info('Input is nonempty and within the size limit.')
  el('inspect').setAttribute('aria-disabled', 'true')
  el('name').textContent = 'Checking the pasted table…'
  try {
    cancelInspection = beginInspection(
      input,
      (result) => {
        cancelInspection = null
        el('inspect').removeAttribute('aria-disabled')
        el('name').textContent = ''
        if (result.error) {
          log.replaceChildren()
          if (result.stage === 'table') info('Table inspection failed.')
          else if (result.stage === 'model')
            info('Model construction or row verification failed.')
          else info('Inspector stopped before completion.')
          el('error').textContent = result.error
          return
        }
        snapshot = result.snapshot
        info('Table headers and row widths validated.')
        info('People, roles and team fields absorbed into the model.')
        info('Every source row accounted for exactly once.')
        header = snapshot.source.columns
        rows = snapshot.source.rows
        info(
          'Validated structure: ' +
            rows.length +
            ' data rows · ' +
            header.length +
            ' columns.',
        )
        const people = snapshot.people.size
        const unlinked = snapshot.unlinked.length
        el('name').textContent =
          name +
          ' validated: ' +
          rows.length +
          ' ' +
          (rows.length === 1 ? 'row' : 'rows') +
          ' and ' +
          header.length +
          ' columns. ' +
          people +
          ' ' +
          (people === 1 ? 'person' : 'people') +
          ' identified' +
          (unlinked
            ? ' · ' +
              unlinked +
              ' ' +
              (unlinked === 1 ? 'row' : 'rows') +
              ' without a number'
            : '') +
          '.'
        el('columns').replaceChildren(
          ...header.map((value, i) => {
            const label = document.createElement('label')
            const box = document.createElement('input')
            box.type = 'checkbox'
            box.checked = true
            label.append(box, value || 'Column ' + (i + 1))
            return label
          }),
        )
        refresh()
        el('workspace').hidden = false
        info('Preview displayed.')
        if (result.summary && currentDebug()) showSummary(result.summary)
      },
      progress,
    )
  } catch {
    info('Inspector could not start.')
    el('inspect').removeAttribute('aria-disabled')
    el('name').textContent = ''
    el('error').textContent =
      'The secure inspector could not start in this browser.'
  }
}

function refresh() {
  start = 0
  matches = filterRows(rows, el('query').value)
  selected = Array.from(el('columns').querySelectorAll('input'), (box, i) =>
    box.checked ? i : -1,
  ).filter((i) => i >= 0)
  render()
}

function previewRows(data) {
  return project([header, ...data], selected, el('trim').checked)
}

function render() {
  const empty = !selected.length
  const end = Math.min(start + size, matches.length)
  el('prev').disabled = !start || empty
  el('next').disabled = end >= matches.length || empty
  el('count').textContent = empty
    ? 'Select at least one column.'
    : `${matches.length ? start + 1 : 0}–${end} of ${matches.length} matches · ${rows.length} rows`
  const table = document.querySelector('table')
  table.replaceChildren()
  if (empty) return
  for (const [index, row] of previewRows(matches.slice(start, end)).entries()) {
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

el('paste').addEventListener('paste', (event) => {
  const clipboard = event.clipboardData
  if (!clipboard) return
  const html = clipboard.getData('text/html')
  event.preventDefault()
  resetData()
  log.replaceChildren()
  const input =
    html.length > maxInput || hasTable(html)
      ? html
      : clipboard.getData('text/plain')
  info(
    'Paste received. Input size: ' +
      input.length +
      ' UTF-16 code units. Select Inspect to validate it.',
  )
  oversizedPaste = input.length > maxInput
  pendingPaste = oversizedPaste ? null : input
  if (pendingPaste || oversizedPaste)
    el('name').textContent =
      'Paste received. Select Inspect pasted data to validate it.'
})
el('paste').addEventListener('input', () => {
  const text = el('paste').value
  resetData()
  log.replaceChildren()
  el('paste').value = text
})
el('inspect').onclick = () => {
  if (el('inspect').hasAttribute('aria-disabled')) return
  if (oversizedPaste) {
    resetData()
    info('Input exceeds the size limit.')
    el('error').textContent = tooLarge
    return
  }
  load('Scouts table', pendingPaste ?? el('paste').value)
}
function clear() {
  setDebug(false)
  resetData()
}
el('clear').onclick = () => {
  clear()
  el('paste').focus()
  el('name').textContent = 'Data cleared.'
}
window.addEventListener('pagehide', clear)
window.addEventListener('pageshow', clear)
el('sample').onclick = () => {
  log.replaceChildren()
  load(
    'Sample Scouts table',
    `
  <table><thead>
    <tr><th colspan="4">Membership</th><th colspan="2">Training</th></tr>
    <tr><th>Number</th><th>Name</th><th>Role</th><th>Start Date</th><th>Team</th><th>Safety</th></tr>
  </thead><tbody>
    <tr><td>007</td><td>Ada Reedmere</td><td>Team Member</td><td>11/06/2025</td><td>1st Bristol Scouts</td><td>Current</td></tr>
    <tr><td>008</td><td>Nico Thornward</td><td>Team Member</td><td>01/12/2026</td><td>1st Anytown Cubs</td><td>Pending</td></tr>
    <tr><td>009</td><td>Cleo Elmford</td><td>Team Leader</td><td>21/09/2024</td><td>1st Bristol Beavers</td><td></td></tr>
  </tbody></table>`,
  )
}
el('query').oninput = el('columns').onchange = el('trim').onchange = refresh
el('prev').onclick = () => {
  start -= size
  render()
}
el('next').onclick = () => {
  start += size
  render()
}
