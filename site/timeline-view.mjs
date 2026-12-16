function dueDate(row) {
  const [year, month, day] = row.date.split('-')
  return day + '/' + month + '/' + year
}

export const headings = [
  ['Governance type', (row) => row.kind],
  ['Requirement', (row) => row.requirement],
  ['Due Window', (row) => row.window.label, (row) => row.window.rank],
  ['Single Unit', (row) => row.unit],
  ['Name', (row) => row.name],
  ['Email', (row) => row.email],
  [
    'How far away',
    (row) => dueDate(row) + ' ' + row.distance,
    (row) => row.days,
  ],
  ['Explanation', explainEntry],
]
const el = (id) => document.getElementById(id)
const size = 50
const quickLimit = 30
const normal = (value) => String(value).trim().toLowerCase()

export function quickChoices(rows, get) {
  const choices = new Map()
  for (const row of rows) {
    const value = String(get(row)).trim()
    const key = normal(value)
    if (choices.has(key)) continue
    choices.set(key, value)
    if (choices.size === quickLimit) break
  }
  return [...choices.values()]
}

function makeOption(value, label) {
  const option = document.createElement('option')
  option.value = value
  option.textContent = label
  return option
}
const compare = (a, b) =>
  typeof a === 'number' ? a - b : a.localeCompare(b, 'en-GB')
export function explainEntry({ basis, sourceRows }) {
  const shown = sourceRows.slice(0, 5)
  const extra = sourceRows.length - shown.length
  return (
    basis +
    '. Pasted appointment ' +
    (sourceRows.length === 1 ? 'row ' : 'rows ') +
    shown.join(', ') +
    (extra ? ' and ' + extra + ' more' : '') +
    '.'
  )
}
export function renderTimeline({ asOf, rows, review }, imported) {
  const provenance = el('report-provenance')
  provenance.textContent =
    'As of ' +
    asOf +
    ' · ' +
    imported +
    ' imported appointment rows · ' +
    rows.length +
    ' timeline entries · ' +
    review.length +
    ' needs-review entries'
  const table = el('timeline')
  const head = table.createTHead().insertRow()
  const body = table.createTBody()
  const filters = []
  const headers = []
  const count = el('count')
  let index = headings.findIndex(([label]) => label === 'How far away'),
    ascending = true,
    start = 0
  function render(prefix = '') {
    const queries = filters.map(({ dropdown, search, choices }, i) => {
      const selection = dropdown.value
      const query = selection === 'search' ? normal(search.value) : ''
      const exact = selection.startsWith('choice-')
      headers[i].toggleAttribute('data-filter-active', exact || Boolean(query))
      return {
        exact,
        query: exact ? normal(choices[selection.slice(7)]) : query,
      }
    })
    const matches = rows.filter((row) =>
      headings.every(([, get], i) => {
        const { exact, query } = queries[i]
        if (exact) return normal(get(row)) === query
        return !query || normal(get(row)).includes(query)
      }),
    )
    if (index >= 0) {
      const [, get, sort = get] = headings[index]
      matches.sort((a, b) => (ascending ? 1 : -1) * compare(sort(a), sort(b)))
    }
    body.replaceChildren()
    const end = Math.min(start + size, matches.length)
    for (const row of matches.slice(start, end)) {
      const tr = body.insertRow()
      tr.dataset.urgency = row.window.color
      for (const [label, get] of headings) {
        const td = tr.insertCell()
        td.dir = 'auto'
        if (label === 'How far away') {
          td.className = 'timeline-due'
          const date = document.createElement('time')
          date.dateTime = row.date
          date.textContent = dueDate(row)
          const distance = document.createElement('span')
          distance.textContent = row.distance
          td.append(date, distance)
        } else if (label === 'Explanation') {
          const details = document.createElement('details')
          const summary = document.createElement('summary')
          summary.textContent = 'Explanation'
          const evidence = document.createElement('span')
          evidence.textContent = explainEntry(row)
          details.append(summary, evidence)
          td.append(details)
        } else {
          td.textContent = String(get(row))
        }
      }
    }
    const summary =
      (matches.length ? start + 1 : 0) +
      '–' +
      end +
      ' of ' +
      matches.length +
      ' timeline entries'
    if (count.textContent !== prefix + summary)
      count.textContent = prefix + summary
    el('prev').disabled = start === 0
    el('next').disabled = end >= matches.length
  }
  for (const [[label, get], i] of headings.map((entry, i) => [entry, i])) {
    const th = document.createElement('th')
    th.scope = 'col'
    headers.push(th)
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'timeline-sort'
    button.textContent = label
    if (label === 'How far away') th.setAttribute('aria-sort', 'ascending')
    const indicator = document.createElement('span')
    indicator.className = 'timeline-sort-indicator'
    indicator.setAttribute('aria-hidden', 'true')
    button.append(indicator)
    button.onclick = () => {
      ascending = index !== i || !ascending
      index = i
      for (const header of headers) header.removeAttribute('aria-sort')
      th.setAttribute('aria-sort', ascending ? 'ascending' : 'descending')
      start = 0
      render()
    }
    const dropdown = document.createElement('select')
    dropdown.className = 'timeline-filter'
    dropdown.setAttribute('aria-label', 'Filter ' + label)
    dropdown.autocomplete = 'off'
    dropdown.append(makeOption('', 'Filter…'))
    const choices = quickChoices(rows, get)
    for (const [choice, n] of choices.map((entry, index) => [entry, index])) {
      const words = choice.replace(/\s+/g, ' ')
      const optionLabel = words.length > 64 ? words.slice(0, 63) + '…' : words
      dropdown.append(makeOption('choice-' + n, optionLabel || '(Blank)'))
    }
    dropdown.append(makeOption('search', 'Search…'))
    const search = document.createElement('input')
    search.type = 'search'
    search.className = 'timeline-filter timeline-search'
    search.placeholder = 'Search…'
    search.autocomplete = 'off'
    search.spellcheck = false
    search.setAttribute('aria-label', 'Search ' + label)
    search.hidden = true
    function filterChanged() {
      start = 0
      render()
    }
    dropdown.onchange = () => {
      search.hidden = dropdown.value !== 'search'
      if (search.hidden) search.value = ''
      else search.focus()
      filterChanged()
    }
    search.oninput = filterChanged
    filters.push({ dropdown, search, choices })
    th.append(button, dropdown, search)
    head.append(th)
  }
  el('reset-filters').onclick = () => {
    for (const { dropdown, search } of filters) {
      dropdown.value = ''
      search.value = ''
      search.hidden = true
    }
    start = 0
    render('Filters cleared. ')
  }
  el('prev').onclick = () => {
    start -= size
    render()
  }
  el('next').onclick = () => {
    start += size
    render()
  }
  el('review').hidden = !review.length
  el('review-title').textContent = 'Needs review (' + review.length + ')'
  let reviewStart = 0
  const reviewRender = () => {
    const list = el('review-list')
    list.replaceChildren()
    for (const issue of review.slice(reviewStart, reviewStart + size)) {
      const li = document.createElement('li')
      li.textContent = [issue.name, issue.requirement, issue.reason]
        .filter(Boolean)
        .join(' · ')
      list.append(li)
    }
    el('review-prev').disabled = !reviewStart
    el('review-next').disabled = reviewStart + size >= review.length
  }
  el('review-prev').onclick = () => {
    reviewStart -= size
    reviewRender()
  }
  el('review-next').onclick = () => {
    reviewStart += size
    reviewRender()
  }
  reviewRender()
  render()
}
