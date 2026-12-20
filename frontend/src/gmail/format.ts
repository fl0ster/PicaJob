import { formatShortDay } from '../interviews/interviewRounds.ts'

/** "14:32" today, "18 Dec, 14:32" on another day. */
export function clock(iso: string): string {
  const at = new Date(iso)
  const time = at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  return at.toDateString() === new Date().toDateString() ? time : `${formatShortDay(at)}, ${time}`
}

export const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
