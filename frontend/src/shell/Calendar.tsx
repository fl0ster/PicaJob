import { useState } from 'react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'
import { toLocalInput } from '../applications/api.ts'
import './calendar.css'

const names = (options: Intl.DateTimeFormatOptions) => (date: Date) => date.toLocaleDateString(undefined, options)
const formatMonth = names({ month: 'long', year: 'numeric' })
const formatWeekday = names({ weekday: 'short' })

type Props = {
  /** The picked day, `YYYY-MM-DD`; empty while none is. */
  value: string
  onPick: (day: string) => void
  /** Earliest and latest day that can be picked. */
  min?: string
  max?: string
  /** The month and year can be picked from menus too, for a day that may be years away. */
  menus?: boolean
  /** Days that have something, and what to call that ("logged"). */
  marked?: Set<string>
  markedLabel?: string
  /** Stands on the page instead of opening in a panel: doesn't take the focus, and turns to the
   * month of a `value` picked elsewhere. */
  inline?: boolean
}

const isoDay = (date: Date) => toLocalInput(date).slice(0, 10)
const formatDay = names({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** A month of days to pick one from. */
export default function Calendar({
  value,
  onPick,
  min,
  max,
  menus = false,
  marked,
  markedLabel,
  inline = false,
}: Props) {
  const picked = value ? new Date(`${value}T00:00`) : undefined
  const first = min ? new Date(`${min}T00:00`) : undefined
  const last = max ? new Date(`${max}T00:00`) : undefined
  // Leafed to from this value; another value shows its own month again.
  const [leafed, setLeafed] = useState<{ from: string; month: Date } | null>(null)

  return (
    <div className="calendar">
      <DayPicker
        mode="single"
        required
        autoFocus={!inline}
        // In a panel the height stays, so nothing moves under the pointer.
        fixedWeeks={!inline}
        showOutsideDays
        navLayout="around"
        weekStartsOn={1}
        defaultMonth={picked}
        selected={picked}
        disabled={[...(first ? [{ before: first }] : []), ...(last ? [{ after: last }] : [])]}
        {...(menus && {
          captionLayout: 'dropdown',
          reverseYears: true,
          startMonth: first ?? new Date('1950-01-01T00:00'),
          endMonth: last ?? new Date(new Date().getFullYear() + 10, 11),
        })}
        {...(inline && {
          month: leafed?.from === value ? leafed.month : picked,
          onMonthChange: (month: Date) => setLeafed({ from: value, month }),
          startMonth: first,
          endMonth: last,
        })}
        {...(marked && {
          modifiers: { marked: (date: Date) => marked.has(isoDay(date)) },
          modifiersClassNames: { marked: 'marked' },
          labels: {
            labelDayButton: (date: Date, modifiers: Record<string, boolean>) =>
              [formatDay(date), modifiers.marked && markedLabel].filter(Boolean).join(', '),
          },
        })}
        onSelect={(date) => onPick(isoDay(date))}
        formatters={{ formatCaption: formatMonth, formatWeekdayName: formatWeekday }}
      />
    </div>
  )
}
