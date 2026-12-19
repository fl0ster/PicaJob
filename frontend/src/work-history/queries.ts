import { useQuery } from '@tanstack/react-query'
import { qk, queryClient } from '../shell/queryClient.ts'
import { type Journal, type JournalNote, type WorkHistoryEntry, journalApi, workHistoryApi } from './api.ts'

/** How often the entries are reloaded while one is being filled in from its application, in ms. */
const PREFILL_POLL_MS = 3000

/**
 * The work history, shared by My Career, Employment and the dashboard's journal widget (one
 * request, one cache entry). Refetched after any change here (see shell/invalidation.ts) and,
 * while an entry is being filled in from its application in the background, every few seconds.
 */
export function useWorkHistory() {
  return useQuery({
    queryKey: qk.workHistory,
    queryFn: ({ signal }) => workHistoryApi.list(signal),
    refetchInterval: (query) =>
      query.state.data?.some((e) => e.prefill_state === 'queued') ? PREFILL_POLL_MS : false,
  })
}

/** Replaces the cached work history (after a change whose result is already known). */
export function setWorkHistory(update: (prev: WorkHistoryEntry[]) => WorkHistoryEntry[]) {
  queryClient.setQueryData<WorkHistoryEntry[]>(qk.workHistory, (prev) => (prev ? update(prev) : prev))
}

/** A position's work journal, refetched after any change to the work history and, with
 * `pollWhileRefreshing` (ms), that often while the worker regenerates its summaries. */
export function useJournal(roleId: number, pollWhileRefreshing?: number) {
  return useQuery({
    queryKey: qk.journal(roleId),
    queryFn: ({ signal }) => journalApi.get(roleId, signal),
    refetchInterval: (query) => (pollWhileRefreshing && query.state.data?.refreshing ? pollWhileRefreshing : false),
  })
}

export function setJournal(roleId: number, journal: Journal) {
  queryClient.setQueryData(qk.journal(roleId), journal)
}

/** Shows a note just saved straight away, in its place (newest first), ahead of the refetch. */
export function addJournalNote(roleId: number, note: JournalNote) {
  queryClient.setQueryData<Journal>(qk.journal(roleId), (prev) => {
    if (!prev) return prev
    const others = prev.entries.filter((n) => n.id !== note.id)
    const at = others.findIndex((n) => n.logged_on <= note.logged_on)
    return { ...prev, entries: at < 0 ? [...others, note] : [...others.slice(0, at), note, ...others.slice(at)] }
  })
}
