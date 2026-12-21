import { useEffect, useRef } from 'react'
import { createStore, useStore } from '../shell/store.ts'

const API = '/api/feed'

/** The job repository bundled with docker-compose (offered as a suggestion). */
export const BUNDLED_REPOSITORY = 'http://job-repository:8100'

/** The job feed (the job repository) as the Jobs page sees it. */
export type FeedStatus = {
  /** Nothing to report: shown only when false. */
  ok: boolean
  /** A job repository is chosen (or set by the server); without one no jobs are pulled. */
  configured: boolean
  /** The repository's address; null when none is configured. */
  scraper_url: string | null
  /** Where the address comes from: saved on the Jobs page, or the server's environment. */
  url_source: 'saved' | 'env' | null
  /** A read token is sent to it (the token itself is never returned). */
  has_token: boolean
  /** A managed scraper (token configured); else the bundled one. */
  managed: boolean
  reachable: boolean
  /** Why the scraper could not be reached just now. */
  error: string | null
  last_sync_at: string | null
  /** Error of the last sync; null when it succeeded. */
  last_sync_error: string | null
  /** Sources whose postings were missed recently (the app was off longer than the feed keeps them). */
  truncated: { source: string; at: string }[]
}

/** A connection check of a repository address (nothing saved). */
export type RepositoryCheck = {
  ok: boolean
  /** The address as it would be saved. */
  url: string
  error: string | null
  version: string | null
  /** Role categories it offers. */
  categories: number | null
  /** Job boards it serves. */
  sources: number | null
}

async function parse<T>(res: Response): Promise<T> {
  if (res.ok) return (await res.json()) as T
  let message = `HTTP ${res.status}`
  try {
    const detail = (await res.json())?.detail
    if (typeof detail === 'string') message = detail
  } catch {
    // keep the status message
  }
  throw new Error(message)
}

export const feedApi = {
  status: (signal?: AbortSignal) => fetch(API, { signal }).then((r) => parse<FeedStatus>(r)),
  /** Starts a feed sync now; the server reuses the scheduled one when it is already active. */
  sync: () => fetch(`${API}/sync`, { method: 'POST' }).then((r) => parse<unknown>(r)),
  /** Saves the repository address (blank = the server's default). `token` null keeps the saved
   * one, '' removes it. Another address starts a sync from its feed's start. */
  saveRepository: (url: string, token: string | null) =>
    fetch(`${API}/repository`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, token }),
    }).then((r) => parse<FeedStatus>(r)),
  /** Checks an address without saving it; `token` null uses the one saving would keep. */
  testRepository: (url: string, token: string | null) =>
    fetch(`${API}/repository/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, token }),
    }).then((r) => parse<RepositoryCheck>(r)),
}

/** The last feed status, shared by the Jobs page's notice and its repository chip. */
export const feedStore = createStore<FeedStatus | null>(null)

/** (Re)load the feed status into `feedStore`. */
export function loadFeed(signal?: AbortSignal): Promise<FeedStatus> {
  return feedApi.status(signal).then((status) => {
    feedStore.set(status)
    return status
  })
}

/** How often the feed status is re-checked while the Jobs page is open. */
const STATUS_INTERVAL = 5 * 60_000

/** The job repository's state: connected, unreachable, none set, or not loaded yet. */
export function repositoryHealth(feed: FeedStatus | null): 'ok' | 'down' | 'none' | 'unknown' {
  if (feed === null) return 'unknown'
  if (!feed.configured) return 'none'
  return feed.reachable ? 'ok' : 'down'
}

/** Whether the job repository is missing or cannot be reached (no new jobs arrive). */
export function repositoryDown(feed: FeedStatus | null): boolean {
  const state = repositoryHealth(feed)
  return state === 'none' || state === 'down'
}

/** The feed problems worth telling the user about (empty when all is well). No repository at
 * all is not one: the repository chip and the empty job list say so. */
export function feedIssues(feed: FeedStatus): string[] {
  const scraper = feed.managed ? 'The managed job repository' : 'The job repository'
  const out: string[] = []
  if (!feed.configured) return out
  if (!feed.reachable) {
    out.push(`${scraper} can't be reached, so no new jobs arrive until it's back.`)
  } else if (feed.last_sync_error) {
    out.push(`The last sync failed: ${feed.last_sync_error}`)
  }
  if (feed.truncated.length > 0) {
    const sources = feed.truncated.map((t) => t.source).join(', ')
    out.push(`Some postings from ${sources} were missed: the app was offline longer than the feed keeps them.`)
  }
  return out
}

/** A sync older than this (the server syncs every 15 min) means the scheduler is not running
 * it: the page then starts one itself, once per visit. */
const STALE_SYNC_MS = 30 * 60_000

/** Feed status for the Jobs page: ``problems`` is empty unless something is wrong. Syncing is
 * done by the server's scheduler; as a safety net, a page opened on a stale feed starts one
 * sync (its results arrive with the page's regular polling). */
export function useFeed() {
  const feed = useStore(feedStore)
  const nudged = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    const load = () => {
      if (document.hidden) return
      loadFeed(controller.signal)
        .then((status) => {
          const last = status.last_sync_at ? Date.parse(status.last_sync_at) : 0
          if (!nudged.current && status.reachable && Date.now() - last > STALE_SYNC_MS) {
            nudged.current = true
            feedApi.sync().catch(() => {
              /* the scheduler or the next visit tries again */
            })
          }
        })
        .catch(() => {
          /* keep the last status; the next check tries again */
        })
    }
    load()
    const timer = window.setInterval(load, STATUS_INTERVAL)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [])

  return { feed, problems: feed ? feedIssues(feed) : [] }
}
