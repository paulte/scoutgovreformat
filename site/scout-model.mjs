// Role observations preserve the source row, even when their visible role
// labels repeat. Only membership Number is a person identity key.
export const checkNames = [
  'Declaration',
  'Profile',
  'References',
  'CE Check',
  'Welcome',
  'Growing Roots Learning',
  'Trustee Check',
  'Disclosure',
]
const learningNames = [
  'Creating Inclusion',
  'Data Protection in Scouts',
  'Who We Are and What We Do',
  'Safeguarding',
  'Safety',
  'First Response',
  'Delivering a Great Programme',
  'Being a Trustee in Scouts',
  'Leading Scout Volunteers',
]
export const isLearningTopic = (topic) => learningNames.includes(topic)
export const hasExpiry = new Set([
  'Safeguarding',
  'Safety',
  'First Response',
  'DBS',
])
export const topics = [...learningNames, 'DBS']
const key = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase()
const missing = (text) => text === '' || text.toLowerCase() === 'undefined'

function observed(raw) {
  if (raw === undefined) return { state: 'absent', raw: null }
  return { state: missing(raw.trim()) ? 'blank' : 'present', raw }
}

const presentText = (raw) =>
  observed(raw).state === 'present' ? raw.trim() : null

export function decodeLearningMark(raw) {
  const entry = observed(raw)
  const mark = raw?.trim().replace(/[\uFE0E\uFE0F]/g, '')
  if (mark === '✅')
    return {
      ...entry,
      result: 'passed',
      applicability: 'required',
      timing: 'unknown',
    }
  if (mark === '✔')
    return {
      ...entry,
      result: 'passed',
      applicability: 'not-required',
      timing: 'unknown',
    }
  if (mark === '❌')
    return {
      ...entry,
      result: 'not-met',
      applicability: 'required',
      timing: 'overdue',
    }
  if (mark === '⚡')
    return {
      ...entry,
      result: 'unknown',
      applicability: 'unknown',
      timing: 'expiring-soon',
    }
  return {
    ...entry,
    result: 'unknown',
    applicability: 'unknown',
    timing: 'unknown',
  }
}

function dateValue(raw) {
  const data = observed(raw)
  if (data.state !== 'present') return { ...data, iso: null }
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw.trim())
  if (!match) return { ...data, state: 'invalid', iso: null }
  const [d, m, y] = match.slice(1).map(Number)
  const monthDays = [
    31,
    y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]
  if (y < 1 || !(d >= 1 && d <= monthDays[m - 1]))
    return { ...data, state: 'invalid', iso: null }
  return {
    ...data,
    iso:
      match[3] +
      '-' +
      String(m).padStart(2, '0') +
      '-' +
      String(d).padStart(2, '0'),
  }
}

function integerValue(raw) {
  const data = observed(raw)
  if (data.state !== 'present') return { ...data, value: null }
  const trimmed = raw.trim(),
    value = Number(trimmed)
  return /^[+-]?\d+$/.test(trimmed) && Number.isSafeInteger(value)
    ? { ...data, value }
    : { ...data, state: 'invalid', value: null }
}

function repeatedValues(rows, pick) {
  const values = new Set()
  const seen = []
  for (const row of rows) {
    const value = pick(row)
    if (value === null) continue
    values.add(value)
    seen.push(row.rowId)
  }
  return values.size > 1 ? seen : null
}

export function buildSnapshot([columns, ...rows], onRow) {
  const columnIndex = new Map(columns.map((name, i) => [key(name), i]))
  const mapped = new Set()
  const configured = (name) => columnIndex.has(key(name))
  const checkList = checkNames.filter(configured)
  const activeTopics = topics.filter((topic) =>
    [
      topic,
      topic + ' Expiry',
      topic + ' Expiry Days',
      topic + ' Days',
      topic + ' Status',
    ].some(configured),
  )
  const people = new Map()
  const roles = []
  const unlinked = []
  const issues = []
  const roleKeys = new Map()
  const issue = (code, field, sourceRows) =>
    issues.push({ code, field, rows: sourceRows })

  for (const [i, row] of rows.entries()) {
    const rowId = i + 1
    const read = (label) => {
      const index = columnIndex.get(key(label))
      if (i === 0 && index !== undefined) mapped.add(index)
      return row[index]
    }
    const readDate = (label) => {
      const value = dateValue(read(label))
      if (value.state === 'invalid') issue('invalid-date', label, [rowId])
      return value
    }
    const readDays = (label) => {
      const value = integerValue(read(label))
      if (value.state === 'invalid') issue('invalid-day-count', label, [rowId])
      return value
    }
    const number = presentText(read('Number'))
    const entry = {
      rowId,
      number,
      name: observed(read('Name')),
      email: observed(read('Email')),
      role: observed(read('Role')),
      unit: observed(read('Unit')),
      team: observed(read('Team')),
      status: observed(read('Status')),
      startDate: readDate('Start Date'),
      reportedDays: readDays('Days'),
      checklist: Object.fromEntries(
        checkList.map((label) => [label, observed(read(label))]),
      ),
      evidence: new Map(),
    }
    for (const topic of activeTopics) {
      const renewal = hasExpiry.has(topic)
      const status =
        topic === 'DBS' ? observed(read('DBS Status')) : observed(undefined)
      const mark =
        topic === 'DBS'
          ? observed(read(topic))
          : decodeLearningMark(read(topic))
      entry.evidence.set(topic, {
        rowId,
        mark,
        status,
        expiry: renewal ? readDate(topic + ' Expiry') : dateValue(undefined),
        expiryDays: renewal
          ? readDays(topic === 'DBS' ? 'DBS Days' : topic + ' Expiry Days')
          : integerValue(undefined),
      })
    }
    roles.push(entry)
    onRow?.(row, entry)
    if (number === null) {
      unlinked.push(rowId)
      issue('missing-number', 'Number', [rowId])
      continue
    }
    let person = people.get(number)
    if (!person) {
      person = {
        number,
        name: [],
        email: [],
        roleRows: [],
        evidence: new Map(),
      }
      people.set(number, person)
    }
    person.roleRows.push(rowId)
    for (const field of ['name', 'email']) {
      const identity = entry[field]
      if (identity.state === 'present' && !person[field].includes(identity.raw))
        person[field].push(identity.raw)
    }
    for (const [topic, evidence] of entry.evidence) {
      if (!person.evidence.has(topic)) person.evidence.set(topic, [])
      person.evidence.get(topic).push(evidence)
    }
    if (entry.role.state === 'present') {
      const k = JSON.stringify([
        number,
        ...[entry.role, entry.unit, entry.team].map((field) =>
          presentText(field.raw ?? ''),
        ),
        entry.startDate.iso ?? entry.startDate.raw,
      ])
      if (!roleKeys.has(k)) roleKeys.set(k, [])
      roleKeys.get(k).push(rowId)
    }
  }

  for (const matching of roleKeys.values()) {
    if (matching.length > 1) issue('repeated-role-key', 'Role', matching)
  }
  for (const person of people.values()) {
    for (const [field, label] of [
      ['name', 'Name'],
      ['email', 'Email'],
    ]) {
      if (person[field].length > 1)
        issue(
          'competing-identity',
          label,
          person.roleRows.filter(
            (id) => roles[id - 1][field].state === 'present',
          ),
        )
    }
    for (const [topic, list] of person.evidence) {
      const expiries = repeatedValues(list, (entry) => entry.expiry.iso)
      if (expiries) issue('conflicting-evidence', topic + ' Expiry', expiries)
      const reportedDays = repeatedValues(
        list,
        (entry) => entry.expiryDays.value,
      )
      if (reportedDays)
        issue(
          'conflicting-evidence',
          topic === 'DBS' ? 'DBS Days' : topic + ' Expiry Days',
          reportedDays,
        )
      const statuses = repeatedValues(list, (entry) =>
        presentText(entry.status.raw ?? ''),
      )
      if (statuses) issue('conflicting-evidence', topic + ' Status', statuses)
    }
  }
  const unmapped = columns.map((_, i) => i).filter((i) => !mapped.has(i))
  const snapshot = {
    source: { columns, rows },
    numberIndex: columnIndex.get(key('Number')),
    unmapped,
    people,
    roles,
    unlinked,
    issues,
  }
  verifyRowLinks(snapshot)
  return snapshot
}

// Verify the index against the original rows before the worker returns it.
export function verifyRowLinks({ source, roles, people, unlinked }) {
  const numberColumn = source.columns.findIndex(
    (label) => key(label) === 'number',
  )
  const seen = new Uint8Array(source.rows.length)
  const fail = () => {
    throw Error('Row linkage failed')
  }
  if (roles.length !== seen.length) fail()
  function visit(id, number) {
    const index = id - 1
    if (!Number.isInteger(id) || seen[index] !== 0) fail()
    const role = roles[index]
    if (
      role.rowId !== id ||
      role.number !== number ||
      presentText(source.rows[index][numberColumn]) !== number
    )
      fail()
    seen[index] = 1
  }
  for (const [number, person] of people) {
    if (number === null || person.number !== number || !person.roleRows.length)
      fail()
    for (const id of person.roleRows) visit(id, number)
  }
  for (const id of unlinked) visit(id, null)
  if (seen.includes(0)) fail()
}
