import { useCallback, useEffect, useRef, useState } from 'react'
import { QUEUE_JOB_FINISHED, queueApi, type QueueStatus } from './api.ts'

const IDLE_INTERVAL = 5000
const BUSY_INTERVAL = 1500

/**
 * Polls the worker queue. Polls faster while something is running or waiting so the
 * widget tracks job completion closely, and backs off when the queue is idle. Polling
 * pauses while the tab is hidden. Fires `QUEUE_JOB_FINISHED` whenever a job seen earlier has
 * left the queue (finished, failed or cancelled). `refresh(next)` takes a status fetched elsewhere
 * (a cancel's response) or polls right away.
 */
export function useQueueStatus() {
  const [status, setStatus] = useState<QueueStatus | null>(null)
  const [fetchedAt, setFetchedAt] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const refreshRef = useRef<(next?: QueueStatus) => void>(() => {})

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    let seen = new Set<string>()
    /** Bumped by `refresh`, so a poll already under way can't bring back what it replaced. */
    let generation = 0

    const schedule = (busy: boolean) => {
      if (timer) window.clearTimeout(timer)
      timer = window.setTimeout(poll, busy ? BUSY_INTERVAL : IDLE_INTERVAL)
    }

    const take = (next: QueueStatus) => {
      setStatus(next)
      const ids = new Set([...(next.current ? [next.current.job_id] : []), ...next.pending.map((j) => j.job_id)])
      if ([...seen].some((id) => !ids.has(id))) window.dispatchEvent(new Event(QUEUE_JOB_FINISHED))
      seen = ids
      setFetchedAt(Date.now())
      setError(null)
      schedule(next.current !== null || next.pending_count > 0)
    }

    const poll = async () => {
      if (document.hidden) {
        schedule(false)
        return
      }
      const started = generation
      try {
        const next = await queueApi.status()
        if (cancelled || started !== generation) return
        take(next)
      } catch (e) {
        if (cancelled || started !== generation) return
        setError(e instanceof Error ? e.message : String(e))
        schedule(false)
      }
    }

    const onVisible = () => {
      if (document.hidden) return
      if (timer) window.clearTimeout(timer)
      poll()
    }

    refreshRef.current = (next) => {
      if (cancelled) return
      generation += 1
      if (timer) window.clearTimeout(timer)
      if (next) take(next)
      else poll()
    }

    poll()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const refresh = useCallback((next?: QueueStatus) => refreshRef.current(next), [])

  return { status, error, fetchedAt, refresh }
}
