import { CircleCheck, Plus, Send } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, type RefObject, useRef, useState } from 'react'
import DateTimePicker from '../shell/DateTimePicker.tsx'
import { composeNote, isCurrentPosition, journalApi, type JournalNote, today, type WorkHistoryEntry } from './api.ts'
import { lastDay, sayDay } from './journalDays.ts'
import { addJournalNote } from './queries.ts'
import SuggestionPills from './SuggestionPills.tsx'
import WeekStrip from './WeekStrip.tsx'
import './journal.css'

/** Ways to begin, where there are no suggestions (yet): an empty box is the hardest to fill. */
const OPENINGS = ['Finished', 'Solved', 'Decided', 'Learned', 'Helped']

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

type Props = {
  role: WorkHistoryEntry
  /** The days that have a note. */
  logged: Set<string>
  /** The day being logged; its holder may offer other ways to pick one. */
  day: string
  onDayChange: (day: string) => void
  onSaved?: (note: JournalNote) => void
  /** The text box, to send the user to; empty while the day is logged. */
  field?: RefObject<HTMLTextAreaElement | null>
  /** The notes of the day, shown once it is logged; for where they don't stand below anyway. */
  notes?: JournalNote[]
}

/**
 * Logs a day's work on a position: the question, the week it belongs to (its days can be picked),
 * the suggestions and the text (Ctrl/⌘ + Enter saves). A logged day is one line saying so, which
 * can be added to.
 */
export default function JournalComposer({ role, logged, day, onDayChange, onSaved, field, notes = [] }: Props) {
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  /** The logged day more is being added to. */
  const [addingTo, setAddingTo] = useState<string | null>(null)
  /** The day logged last, here and now. */
  const [fresh, setFresh] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ownField = useRef<HTMLTextAreaElement>(null)
  const box = field ?? ownField

  const id = `journal-text-${role.id}`
  // They are drafted from what the user works on now.
  const suggestions = isCurrentPosition(role) ? role.journal_suggestions.slice(0, 3) : []
  const body = composeNote(
    suggestions.filter((s) => picked.includes(s)),
    text,
  )
  // What is already written is never hidden, whatever day is picked.
  const done = logged.has(day) && addingTo !== day && !body
  const said = sayDay(day)
  const did = day === today() || said === 'yesterday' ? `work on ${said}` : `do on ${said}`

  const begin = (opening: string) => {
    setText((t) => (t.trim() ? `${t.trimEnd()}\n${opening} ` : `${opening} `))
    box.current?.focus()
  }

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!body || saving) return
    setSaving(true)
    setError(null)
    try {
      const note = await journalApi.add(role.id, body, day === today() ? undefined : day)
      addJournalNote(role.id, note)
      setText('')
      setPicked([])
      setAddingTo(null)
      setFresh(day)
      onSaved?.(note)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      void submit()
    }
  }

  return (
    <form className="journal-composer" onSubmit={submit}>
      <div className="journal-composer-head">
        {done ? (
          <p className="journal-composer-title">
            <CircleCheck size={20} aria-hidden="true" />
            {capitalize(said)} is logged
            <button
              type="button"
              className="small"
              // Takes the focus over from the form that just went away.
              autoFocus={fresh === day}
              onClick={() => {
                setAddingTo(day)
                requestAnimationFrame(() => box.current?.focus())
              }}
            >
              <Plus size={14} aria-hidden="true" /> Add more
            </button>
          </p>
        ) : (
          <label className="journal-composer-title" htmlFor={id}>
            What {logged.has(day) && 'else '}did you {did}?
          </label>
        )}
        <WeekStrip
          start={role.date_start}
          end={lastDay(role)}
          logged={logged}
          selected={day}
          onPick={onDayChange}
          fresh={fresh}
        />
      </div>
      <span className="sr-only" role="status">
        {fresh === day && done ? 'Saved to your journal' : ''}
      </span>
      {done && notes.length > 0 && (
        <div className="journal-composer-logged">
          {notes.map((note) => (
            <p key={note.id}>{note.body}</p>
          ))}
        </div>
      )}
      {!done && (
        <>
          {suggestions.length > 0 ? (
            <SuggestionPills
              suggestions={suggestions}
              picked={picked}
              onToggle={(s) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))}
            />
          ) : (
            <div className="quick-log-pills" role="group" aria-label="Ways to begin">
              {OPENINGS.map((opening) => (
                <button key={opening} type="button" className="quick-log-pill" onClick={() => begin(opening)}>
                  {opening}…
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={box}
            id={id}
            rows={3}
            value={text}
            placeholder={
              picked.length > 0 ? 'Anything else? Tasks, results, decisions…' : 'A line is enough. Tasks, results, decisions…'
            }
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={10000}
          />
          <div className="journal-composer-foot">
            <DateTimePicker
              dateOnly
              label="Day to log"
              value={day}
              min={role.date_start}
              max={lastDay(role)}
              onChange={onDayChange}
            />
            <button type="submit" disabled={saving || !body} title="Ctrl/⌘ + Enter">
              <Send size={14} aria-hidden="true" /> {saving ? 'Saving…' : 'Log it'}
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          Not saved: {error}
        </p>
      )}
    </form>
  )
}
