import { addDays, isCurrentPosition, type JournalNote, today, type WorkHistoryEntry } from './api.ts'

/*
 * The days of a work journal. Weeks run Monday to Sunday and are known by their Monday; days
 * are ISO dates (YYYY-MM-DD) throughout, so they compare and sort as text.
 */

export const asDate = (day: string) => new Date(`${day}T00:00:00`)

export const isWeekend = (day: string) => [0, 6].includes(asDate(day).getDay())

/** The Monday of the day's week. */
export const weekOf = (day: string) => addDays(day, -((asDate(day).getDay() + 6) % 7))

/** The last day a position can be logged on: today, or its last one. */
export const lastDay = (role: WorkHistoryEntry) => (role.date_end && role.date_end < today() ? role.date_end : today())

/** The days with a note. Until the journal is loaded: those of the last week, which the position carries. */
export const loggedDays = (role: WorkHistoryEntry, notes: JournalNote[] | undefined) =>
  new Set(notes ? notes.map((n) => n.logged_on) : role.journal_recent_days)

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  asDate(day).toLocaleDateString(undefined, {
    ...options,
    ...(day.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }),
  })

/** "Fri 18 Dec" */
export const shortDay = (day: string) => format(day, { weekday: 'short', day: 'numeric', month: 'short' })

/** A day as one says it: "today", "yesterday", "Thursday" within the last week, then "28 November". */
export function sayDay(day: string): string {
  const now = today()
  if (day === now) return 'today'
  if (day === addDays(now, -1)) return 'yesterday'
  if (day < now && day > addDays(now, -7)) return asDate(day).toLocaleDateString(undefined, { weekday: 'long' })
  return format(day, { day: 'numeric', month: 'long' })
}

/** "This week", "Last week", "30 Nov – 6 Dec" */
export function sayWeek(monday: string): string {
  const current = weekOf(today())
  if (monday === current) return 'This week'
  if (monday === addDays(current, -7)) return 'Last week'
  return weekRange(monday)
}

/** "14 – 20 Dec", the way the locale writes a range */
export function weekRange(monday: string): string {
  const sunday = addDays(monday, 6)
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sunday.slice(0, 4) < today().slice(0, 4) && { year: 'numeric' }),
  }).formatRange(asDate(monday), asDate(sunday))
}

/** How steadily a current position is logged: "3 days this week, 9 weeks in a row". Counted in
 * weeks, so a weekend or a day off breaks nothing, and a week just begun doesn't either. Null
 * while there is nothing to say. */
export function rhythm(role: WorkHistoryEntry, logged: Set<string>): string | null {
  if (!isCurrentPosition(role)) return null
  const current = weekOf(today())
  const perWeek = new Map<string, number>()
  for (const day of logged) perWeek.set(weekOf(day), (perWeek.get(weekOf(day)) ?? 0) + 1)
  const thisWeek = perWeek.get(current) ?? 0
  let weeks = 0
  for (let w = thisWeek ? current : addDays(current, -7); perWeek.has(w); w = addDays(w, -7)) weeks++
  return (
    [
      thisWeek > 0 && `${thisWeek} ${thisWeek === 1 ? 'day' : 'days'} this week`,
      weeks > 1 && `${weeks} weeks in a row`,
    ]
      .filter(Boolean)
      .join(', ') || null
  )
}

export type NoteDay = { day: string; notes: JournalNote[] }
export type NoteWeek = { monday: string; days: NoteDay[] }

/** The notes by day, in the order they came in (newest first). */
export function byDay(notes: JournalNote[]): NoteDay[] {
  const days: NoteDay[] = []
  for (const note of notes) {
    const last = days[days.length - 1]
    if (last?.day === note.logged_on) last.notes.push(note)
    else days.push({ day: note.logged_on, notes: [note] })
  }
  return days
}

/** The notes by week, then by day, newest first. */
export function byWeek(notes: JournalNote[]): NoteWeek[] {
  const weeks: NoteWeek[] = []
  for (const day of byDay(notes)) {
    const monday = weekOf(day.day)
    const last = weeks[weeks.length - 1]
    if (last?.monday === monday) last.days.push(day)
    else weeks.push({ monday, days: [day] })
  }
  return weeks
}
