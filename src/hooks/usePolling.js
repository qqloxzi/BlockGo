import { useEffect } from 'react'

export function usePolling(enabled, task, onError, interval = 4000) {
  useEffect(() => {
    if (!enabled) return
    let stopped = false
    let timer
    async function poll() {
      try {
        await task(() => !stopped)
      } catch (error) {
        if (!stopped) onError(error.shortMessage || error.message)
      } finally {
        if (!stopped) timer = window.setTimeout(poll, interval)
      }
    }
    poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [enabled, task, onError, interval])
}
