function dueDate(row) {
  const [year, month, day] = row.date.split('-')
  return day + '/' + month + '/' + year
}

export const headings = [
  ['Governance type', (row) => row.kind],
  ['Requirement', (row) => row.requirement],
  ['Source column', (row) => row.sourceColumn],
  ['Due Window', (row) => row.window.label, (row) => row.window.rank],
  ['Single Unit', (row) => row.unit],
  ['Name', (row) => row.name],
  ['Email', (row) => row.email],
  [
    'How far away',
    (row) => dueDate(row) + ' ' + row.distance,
    (row) => row.days,
  ],
  ['Basis', explainEntry],
]
const el = (id) => document.getElementById(id)
const size = 50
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
export function renderTimeline({ asOf, rows, review }, imported, fingerprint) {
  const provenance = el('report-provenance')
  provenance.textContent =
    'As of ' +
    asOf +
    ' · Ruleset SHA-256 ' +
    fingerprint.slice(0, 12) +
    ' · ' +
    imported +
    ' imported appointment rows · ' +
    rows.length +
    ' timeline entries · ' +
    review.length +
    ' needs-review entries'
  provenance.title = 'Full ruleset SHA-256: ' + fingerprint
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
    const queries = filters.map((filter, i) => {
      const query = filter.value.trim().toLowerCase()
      headers[i].toggleAttribute('data-filter-active', Boolean(query))
      return query
    })
    const matches = rows.filter((row) =>
      headings.every(([, get], i) =>
        String(get(row)).toLowerCase().includes(queries[i]),
      ),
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
        } else if (label === 'Basis') {
          const details = document.createElement('details')
          const summary = document.createElement('summary')
          summary.textContent = 'Basis'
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
  for (const [[label], i] of headings.map((entry, i) => [entry, i])) {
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
    const filter = document.createElement('input')
    filter.type = 'search'
    filter.className = 'timeline-filter'
    filter.placeholder = 'Filter…'
    filter.autocomplete = 'off'
    filter.spellcheck = false
    filter.setAttribute('aria-label', 'Filter ' + label)
    filter.oninput = () => {
      start = 0
      render()
    }
    filters.push(filter)
    th.append(button, filter)
    head.append(th)
  }
  el('reset-filters').onclick = () => {
    for (const filter of filters) filter.value = ''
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
