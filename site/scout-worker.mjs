import {InputError,parseScoutTable} from './scout-table.mjs'
import {buildSnapshot} from './scout-model.mjs'

self.onmessage = ({data}) => {
  try {
    self.postMessage({snapshot:buildSnapshot(parseScoutTable(data))})
  } catch (error) {
    self.postMessage({error:error instanceof InputError ? error.message :
      'The table could not be inspected. Copy a fresh selection from scouts.org.uk and try again.'})
  }
}
