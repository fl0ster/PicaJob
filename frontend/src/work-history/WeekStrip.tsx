import { Check } from 'lucide-react'
import { addDays, today } from './api.ts'
import { asDate, isWeekend, shortDay } from './journalDays.ts'
import './journal.css'

type Props = {
  /** The position's first day: the days before it are no gaps. */
  start: string
  /** The last day shown: today, unless the position ended. */
  end?: string
  logged: Set<string>
  selected: string
  /** Makes each day a button that picks it. */
  onPick?: (day: string) => void
  /** Just logged: its check pops in. */
  fresh?: string | null
}

/** Seven days, ending today: which have a log, and the day being logged. When an earlier day is
 * picked, they move back to it. */
export default function WeekStrip({ start, end = today(), logged, selected, onPick, fresh }: Props) {
  // An older day stands in the middle of its neighbours.
  const around = addDays(selected, 3)
  const last = selected > addDays(end, -7) || around > end ? end : around
  const days = Array.from({ length: 7 }, (_, i) => addDays(last, i - 6))
  return (
    <ol className="week-strip" aria-label={last === today() ? 'Your last seven days' : 'Seven days of your journal'}>
      {days.map((d) => {
        const before = d < start
        const has = logged.has(d)
        const name = `${shortDay(d)}: ${before ? 'before this position' : has ? 'logged' : 'no log'}`
        const classes = [
          'week-strip-day',
          has && 'logged',
          before && 'before',
          isWeekend(d) && !has && 'weekend',
          d === selected && 'selected',
          d === fresh && 'fresh',
        ]
        const mark = (
          <>
            <span className="week-strip-name" aria-hidden="true">
              {asDate(d).toLocaleDateString(undefined, { weekday: 'narrow' })}
            </span>
            <span className="week-strip-dot" aria-hidden="true">
              {has && <Check size={onPick ? 13 : 10} strokeWidth={3} />}
            </span>
          </>
        )
        return (
          <li key={d} className={classes.filter(Boolean).join(' ')} {...(!onPick && { 'aria-label': name, title: name })}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(d)}
                disabled={before}
                aria-pressed={d === selected}
                aria-label={name}
                title={name}
              >
                {mark}
              </button>
            ) : (
              mark
            )}
          </li>
        )
      })}
    </ol>
  )
}
