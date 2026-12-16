export function filterRows(rows, query) {
  const term = query.toLowerCase()
  return term
    ? rows.filter((row) => row.some((v) => v.toLowerCase().includes(term)))
    : rows
}

export function project(rows, columns, trim) {
  if (!columns.length) throw Error('Select at least one column.')
  return rows.map((row) => columns.map((i) => (trim ? row[i].trim() : row[i])))
}
