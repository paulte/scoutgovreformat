import { maxParseMs } from './input-limits.mjs'

export function beginInspection(input, asOf, deliver, progress) {
  // Replaced at build time with the trusted worker bundle, never pasted data.
  const url = URL.createObjectURL(
    new Blob([SCOUT_WORKER_SOURCE], { type: 'text/javascript' }),
  )
  let worker,
    timer,
    active = true
  function cancel() {
    if (!active) return
    active = false
    clearTimeout(timer)
    worker?.terminate()
    URL.revokeObjectURL(url)
  }
  function finish(result) {
    if (!active) return
    cancel()
    deliver(result)
  }
  try {
    worker = new Worker(url)
    worker.onmessage = ({ data }) => {
      if (!active) return
      if (data.progress) progress?.(data.progress)
      else finish(data)
    }
    worker.onerror = (event) => {
      event.preventDefault()
      finish({ error: 'The secure inspector could not start in this browser.' })
    }
    timer = setTimeout(
      () =>
        finish({
          error:
            'Inspection took too long. Copy a smaller selection and try again.',
        }),
      maxParseMs,
    )
    worker.postMessage({ input, asOf, debug: Boolean(progress) })
    return cancel
  } catch (error) {
    cancel()
    throw error
  }
}
