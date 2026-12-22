const QUEUE_API = '/api/queue'

/** Fired on `window` when the worker finishes a job (it may have scraped, scored or moved
 * applications), so data the shell shows outside the current page (the menu badges) can refresh. */
export const QUEUE_JOB_FINISHED = 'queue:job-finished'

/** Fields shared by every background job the API exposes. */
export type BackgroundJob = {
  job_id: string
  status: string
  source?: string | null
  enqueued_at?: string | null
  started_at?: string | null
  ended_at?: string | null
  error?: string | null
}

const TERMINAL = new Set(['finished', 'failed', 'stopped', 'canceled'])

/** The job will not change any more (it finished, failed or was stopped). */
export function isTerminal(status: string): boolean {
  return TERMINAL.has(status)
}

export type QueueJob = {
  job_id: string
  kind: string
  description: string
  status: string
  enqueued_at?: string | null
  started_at?: string | null
  /** Lightweight details, e.g. `title` and `company` of the job offer being scored. */
  meta: Record<string, string | number | boolean>
  /** `feed`: one of a feed sync's evaluations, run only while nothing else waits. */
  queue?: 'main' | 'feed'
}

export type QueueStatus = {
  current: QueueJob | null
  pending: QueueJob[]
  pending_count: number
}

/** The job was no longer waiting when it was cancelled: the worker took it, or it is done. */
export class NotWaitingError extends Error {}

async function readStatus(res: Response): Promise<QueueStatus> {
  if (res.status === 409) throw new NotWaitingError('The job is no longer waiting')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as QueueStatus
}

export const queueApi = {
  status: async (): Promise<QueueStatus> => readStatus(await fetch(QUEUE_API)),
  /** Cancel one waiting job; resolves to the queue as it is afterwards. */
  cancel: async (jobId: string): Promise<QueueStatus> =>
    readStatus(await fetch(`${QUEUE_API}/pending/${encodeURIComponent(jobId)}`, { method: 'DELETE' })),
  /** Cancel every waiting job (the running one carries on). */
  cancelAll: async (): Promise<QueueStatus> => readStatus(await fetch(`${QUEUE_API}/pending`, { method: 'DELETE' })),
}
