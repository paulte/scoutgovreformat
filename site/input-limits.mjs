export const maxInput = 12 * 1024 * 1024
export const maxCells = 250000
export const maxNodes = 850000
export const maxColumns = 100
export const maxField = 16384
export const maxHeaderRows = 12
export const maxParseMs = 10000
export const tooLarge =
  'This paste is too large. Copy a smaller selection from scouts.org.uk and try again.'

export function hasTable(value) {
  return /<table(?=[\s>])/i.test(value)
}
