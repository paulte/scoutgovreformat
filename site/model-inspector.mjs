import { checkNames, topics, hasExpiry } from './scout-model.mjs'

function value(field) {
  if (!field || field.state === 'absent') return 'Not supplied'
  if (field.state === 'blank') return 'Blank'
  return field.state === 'invalid' ? field.raw + ' (invalid)' : field.raw
}

function describeIssue({ code, field, rows }) {
  const name = code[0].toUpperCase() + code.slice(1).replaceAll('-', ' ')
  const refs = rows.slice(0, 10).join(', ') + (rows.length > 10 ? ' …' : '')
  return (
    name + ' · ' + field + ' · ' + (rows.length === 1 ? 'row ' : 'rows ') + refs
  )
}

export function describeRow(snapshot, id) {
  const { roles, people, source, unmapped } = snapshot
  const role = roles[id - 1]
  if (!role || role.rowId !== id) throw RangeError('Invalid source row')
  const linked = people.get(role.number)?.roleRows ?? []
  const index = linked.indexOf(id)
  const nextRole =
    linked.length > 1 ? linked[(index + 1) % linked.length] : null
  const issues = []
  let after = Infinity,
    first = Infinity
  for (const issue of snapshot.issues) {
    if (issue.rows.includes(id)) issues.push(describeIssue(issue))
    for (const row of issue.rows) {
      if (row > id && row < after) after = row
      if (row !== id && row < first) first = row
    }
  }
  const nextIssue =
    after !== Infinity ? after : first !== Infinity ? first : null
  const groups = {
    'Person and role': [
      ['Number', source.rows[id - 1][snapshot.numberIndex] ?? 'Not supplied'],
      ['Name', value(role.name)],
      ['Email', value(role.email)],
      ['Role', value(role.role)],
      ['Unit', value(role.unit)],
      ['Team', value(role.team)],
      ['Status', value(role.status)],
      ['Start date', value(role.startDate)],
      ['Days', value(role.reportedDays)],
    ],
    Checklist: checkNames.map((label) => [label, value(role.checklist[label])]),
    'Learning and DBS': [],
    'Unmapped columns': unmapped.map((i) => [
      source.columns[i],
      source.rows[id - 1][i] || 'Blank',
    ]),
  }
  for (const topic of topics) {
    const { mark, status, expiry, expiryDays } = role.evidence.get(topic) ?? {}
    const parts = [value(mark)]
    if (mark?.result) parts.push(mark.result, mark.applicability, mark.timing)
    if (topic === 'DBS') parts.push('Status ' + value(status))
    if (hasExpiry.has(topic))
      parts.push('Expiry ' + value(expiry), 'Days ' + value(expiryDays))
    groups['Learning and DBS'].push([topic, parts.join(' · ')])
  }
  const position = linked.length
    ? 'Role ' + (index + 1) + ' of ' + linked.length + ' for this person'
    : 'Unlinked row'
  return { position, nextRole, nextIssue, issues, groups }
}

function text(tag, content) {
  const element = document.createElement(tag)
  element.textContent = content
  element.dir = 'auto'
  return element
}

export function renderObservation(snapshot, id, container) {
  const view = describeRow(snapshot, id)
  container.replaceChildren(
    text('h3', 'Source row ' + id + ' · ' + view.position),
  )
  if (view.issues.length) {
    const list = document.createElement('ul')
    for (const issue of view.issues) list.append(text('li', issue))
    container.append(list)
  } else container.append(text('p', 'No model issues flagged for this row.'))
  for (const [title, fields] of Object.entries(view.groups)) {
    if (!fields.length) continue
    const list = document.createElement('dl')
    for (const [label, content] of fields)
      list.append(text('dt', label), text('dd', content))
    container.append(text('h4', title), list)
  }
  return { nextRole: view.nextRole, nextIssue: view.nextIssue }
}
