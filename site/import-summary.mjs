const key = (value) => value?.trim().replace(/\s+/g, ' ').toLowerCase() ?? ''
const field = (value) => {
  const normalized = key(value)
  return normalized === 'undefined' ? '' : normalized
}

export function displayLabel(value) {
  const safe = (value ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
  return safe.length > 100 ? safe.slice(0, 100) + '…' : safe
}

// Source-only counters, used while the worker builds the model.
export function createImportSummary(columns) {
  const index = (name) => {
    const matches = columns.flatMap((value, i) =>
      key(value) === name ? [i] : [],
    )
    return matches.length === 1 ? matches[0] : -1
  }
  const roleColumn = index('role')
  const unitColumn = index('unit')
  const teamColumn = index('team')
  const groupColumn = index('group')
  const districtColumn = index('district')
  const people = new Set()
  const teams = new Set()
  const units = new Set()
  const groups = new Set()
  const districts = new Set()
  const roles = new Map()
  let rows = 0
  let pairs = 0
  let unlinked = 0
  let unscopedTeams = 0
  let unscopedGroups = 0

  return {
    add(row, entry) {
      rows += 1
      const role = field(row[roleColumn])
      const unit = field(row[unitColumn])
      const team = field(row[teamColumn])
      const group = field(row[groupColumn])
      const district = field(row[districtColumn])
      if (unit) units.add(unit)
      if (team && unit) teams.add(JSON.stringify([unit, team]))
      else if (team) unscopedTeams += 1
      if (district) districts.add(district)
      if (group && (district || districtColumn < 0))
        groups.add(JSON.stringify([district, group]))
      else if (group) unscopedGroups += 1
      if (entry.number === null) unlinked += 1
      else people.add(entry.number)
      if (role) {
        if (!roles.has(role))
          roles.set(role, {
            label: displayLabel(row[roleColumn]),
            people: new Set(),
            appointments: 0,
          })
        const bucket = roles.get(role)
        bucket.appointments += 1
        if (entry.number !== null && !bucket.people.has(entry.number)) {
          bucket.people.add(entry.number)
          pairs += 1
        }
      }
    },
    running() {
      return { rows, people: people.size, pairs }
    },
    result() {
      return {
        ...this.running(),
        unlinked,
        units: unitColumn < 0 ? null : units.size,
        teams: teamColumn < 0 || unitColumn < 0 ? null : teams.size,
        groups: groupColumn < 0 ? null : groups.size,
        districts: districtColumn < 0 ? null : districts.size,
        unscopedTeams,
        unscopedGroups,
        roles: [...roles]
          .slice(0, 20)
          .map(([, { label, people, appointments }]) => ({
            label,
            people: people.size,
            appointments,
          })),
        omittedRoles: Math.max(0, roles.size - 20),
      }
    },
  }
}
