import {InputError,parseScoutTable} from './scout-table.mjs'
import {buildSnapshot} from './scout-model.mjs'

self.onmessage = ({data}) => {
  let stage = 'table'
  try {
    const table = parseScoutTable(data)
    stage = 'model'
    self.postMessage({snapshot:buildSnapshot(table)})
  } catch (error) {
    self.postMessage({stage,error:error instanceof InputError ? error.message :
      'The table could not be inspected. Copy a fresh selection from scouts.org.uk and try again.'})
  }
}
