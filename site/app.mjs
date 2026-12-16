import { renderTimeline } from './timeline-view.mjs'
import { hasTable, maxInput, tooLarge } from './input-limits.mjs'
import { beginInspection } from './worker-client.mjs'

const el = (id) => document.getElementById(id)
let cancelInspection
function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n, i) => String(n).padStart(i ? 2 : 4, '0'))
    .join('-')
}

const panel = el('debug-panel')
const log = el('debug-log')
const toggle = el('debug-toggle')
const timelineScroll = el('timeline-scroll')
timelineScroll.addEventListener('keydown', (event) => {
  if (event.target !== timelineScroll || event.defaultPrevented) return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (timelineScroll.scrollWidth <= timelineScroll.clientWidth) return
  event.preventDefault()
  timelineScroll.scrollLeft += event.key === 'ArrowLeft' ? -64 : 64
})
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

function resetData() {
  cancelInspection?.()
  cancelInspection = null
  el('workspace').hidden = true
  el('paste').value = ''
  el('error').textContent = el('name').textContent = ''
  el('report-provenance').textContent = ''
  el('report-provenance').removeAttribute('title')
  el('timeline').replaceChildren()
  el('review-list').replaceChildren()
  el('review').hidden = true
  el('count').textContent = el('review-title').textContent = ''
  for (const id of [
    'prev',
    'next',
    'review-prev',
    'review-next',
    'reset-filters',
  ])
    el(id).onclick = null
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
      '.',
  )
  if (summary.unscopedTeams) {
    info('Not counted without a Unit: ' + summary.unscopedTeams + ' team rows.')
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

function load(name, input, started = performance.now(), pasted = false) {
  resetData()
  log.replaceChildren()
  const receipt = () => {
    if (pasted)
      info(
        'Paste received. Input size: ' + input.length + ' UTF-16 code units.',
      )
  }
  receipt()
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
    info('Input rejected by the size or empty input check.')
    el('error').textContent =
      input.length > maxInput
        ? tooLarge
        : 'Choose Copy to Clipboard on scouts.org.uk, then paste the table here.'
    return
  }
  info('Input is nonempty and within the size limit.')
  el('name').textContent = 'Checking the pasted table…'
  try {
    cancelInspection = beginInspection(
      input,
      localDate(),
      (result) => {
        cancelInspection = null
        el('name').textContent = ''
        if (result.error) {
          log.replaceChildren()
          receipt()
          if (result.stage === 'table') info('Table inspection failed.')
          else if (result.stage === 'model')
            info('Model construction or row verification failed.')
          else info('Inspector stopped before completion.')
          el('error').textContent = result.error
          return
        }
        const { rows, columns, people, unlinked } = result.validated
        info('Table headers and row widths validated.')
        info('People, roles and team fields absorbed into the model.')
        info('Every source row accounted for exactly once.')
        info(
          'Validated structure: ' +
            rows +
            ' data rows · ' +
            columns +
            ' columns.',
        )
        el('name').textContent =
          name +
          ' validated: ' +
          rows +
          ' ' +
          (rows === 1 ? 'row' : 'rows') +
          ' and ' +
          columns +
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
        renderTimeline(result.timeline, rows, SCOUT_RULES_FINGERPRINT)
        el('workspace').hidden = false
        info('Timeline displayed.')
        if (progress && currentDebug()) {
          if (result.summary) showSummary(result.summary)
          const elapsed = Math.round(performance.now() - started)
          info(
            'Processed ' +
              rows +
              (rows === 1 ? ' data row in ' : ' data rows in ') +
              elapsed +
              ' ms.',
          )
        }
      },
      progress,
    )
  } catch {
    info('Inspector could not start.')
    el('name').textContent = ''
    el('error').textContent =
      'The secure inspector could not start in this browser.'
  }
}

el('paste').addEventListener('paste', (event) => {
  const clipboard = event.clipboardData
  if (!clipboard) return
  const started = performance.now()
  event.preventDefault()
  const html = clipboard.getData('text/html')
  const input =
    html.length > maxInput || hasTable(html)
      ? html
      : clipboard.getData('text/plain')
  load('Scouts table', input, started, true)
})
el('paste').addEventListener('input', () => {
  const text = el('paste').value
  resetData()
  log.replaceChildren()
  el('paste').value = text
})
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
