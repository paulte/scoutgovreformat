import { InputError, parseScoutTable } from './scout-table.mjs'
import { buildSnapshot } from './scout-model.mjs'
import { createImportSummary, displayLabel } from './import-summary.mjs'

self.onmessage = ({ data }) => {
  let stage = 'table'
  try {
    const table = parseScoutTable(data.input)
    stage = 'model'
    const summary = data.debug ? createImportSummary(table[0]) : null
    const batchSize = Math.max(1, Math.ceil((table.length - 1) / 15))
    const snapshot = buildSnapshot(
      table,
      summary
        ? (row, entry) => {
            summary.add(row, entry)
            if (
              entry.rowId === 1 ||
              entry.rowId % batchSize === 0 ||
              entry.rowId === table.length - 1
            ) {
              self.postMessage({
                progress: {
                  ...summary.running(),
                  name: displayLabel(entry.name.raw),
                },
              })
            }
          }
        : undefined,
    )
    self.postMessage({ snapshot, summary: summary?.result() })
  } catch (error) {
    self.postMessage({
      stage,
      error:
        error instanceof InputError
          ? error.message
          : 'The table could not be inspected. Copy a fresh selection from scouts.org.uk and try again.',
    })
  }
}
