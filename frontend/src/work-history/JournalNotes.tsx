import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import EmptyState from '../mascot/EmptyState.tsx'
import EditableText from '../shell/EditableText.tsx'
import SaveSlide, { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'
import { journalApi, type JournalNote, today } from './api.ts'
import { asDate, byWeek, type NoteDay, sayWeek, shortDay, weekOf, weekRange } from './journalDays.ts'

/** One raw note. Its text is edited where it stands; emptying it changes nothing, as a note goes
 * away only by Delete. */
function Note({
  roleId,
  note,
  mark,
  track,
  onChanged,
}: {
  roleId: number
  note: JournalNote
  /** `focused`: a link opened the journal at it; `fresh`: just logged. */
  mark: 'focused' | 'fresh' | null
  track: <T>(save: Promise<T>) => Promise<T>
  onChanged: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const remove = () => {
    if (!window.confirm('Delete this note? Its month will be summarised again without it.')) return
    setError(null)
    track(journalApi.remove(roleId, note.id)).then(onChanged, (err: Error) => setError(err.message))
  }

  return (
    <li id={`journal-note-${note.id}`} className={`journal-note${mark ? ` ${mark}` : ''}`}>
      <div className="journal-note-text">
        <EditableText
          value={note.body}
          label={`Note of ${shortDay(note.logged_on)}`}
          placeholder="Leave it empty to keep the note as it was"
          onSave={(body) => track(journalApi.update(roleId, note.id, { body })).then(onChanged)}
          onEmpty={() => {}}
        >
          {(text) => text}
        </EditableText>
        {error && (
          <span className="error" role="alert">
            Not deleted: {error}
          </span>
        )}
      </div>
      <button
        type="button"
        className="journal-note-delete"
        onClick={remove}
        aria-label={`Delete the note of ${shortDay(note.logged_on)}`}
        title="Delete note"
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </li>
  )
}

/** A day of the diary: its date on the left, which shows the saves of its notes. */
function Day({
  roleId,
  day: { day, notes },
  focusNoteId,
  freshNoteId,
  onChanged,
}: {
  roleId: number
  day: NoteDay
  focusNoteId: number | null
  freshNoteId: number | null
  onChanged: () => void
}) {
  const { state, track } = useSaveState()
  const date = asDate(day)
  return (
    <li id={`journal-day-${day}`} className={`journal-day${day === today() ? ' today' : ''}`}>
      <time dateTime={day} title={date.toLocaleDateString(undefined, { dateStyle: 'full' })}>
        <SaveSlide state={state}>{date.toLocaleDateString(undefined, { weekday: 'short' })}</SaveSlide>
        <strong>{date.getDate()}</strong>
      </time>
      <SaveAnnouncement state={state} />
      <ul>
        {notes.map((note) => (
          <Note
            key={note.id}
            roleId={roleId}
            note={note}
            mark={note.id === focusNoteId ? 'focused' : note.id === freshNoteId ? 'fresh' : null}
            track={track}
            onChanged={onChanged}
          />
        ))}
      </ul>
    </li>
  )
}

type Props = {
  roleId: number
  /** Newest first. */
  notes: JournalNote[]
  /** How many weeks to show, unless what is to be shown is further down. */
  weeks: number
  onMore: () => void
  /** A note to mark and bring into view (cited by an interview prep sheet). */
  focusNoteId: number | null
  freshNoteId: number | null
  /** A day to bring into view; a new object does it again. */
  target: { day: string } | null
  onChanged: () => void
}

/** The notes as a diary, newest first: a card per week, its days under each other. */
export default function JournalNotes({
  roleId,
  notes,
  weeks: count,
  onMore,
  focusNoteId,
  freshNoteId,
  target,
  onChanged,
}: Props) {
  const weeks = byWeek(notes)
  const focusDay = notes.find((n) => n.id === focusNoteId)?.logged_on
  const reach = (day: string | undefined) => (day ? weeks.findIndex((w) => w.monday === weekOf(day)) + 1 : 0)
  const shown = weeks.slice(0, Math.max(count, reach(focusDay), reach(target?.day)))

  // Once it is on the page: a prep sheet's citation, then whatever day is picked.
  const hasFocus = focusDay !== undefined
  useEffect(() => {
    if (hasFocus) document.getElementById(`journal-note-${focusNoteId}`)?.scrollIntoView({ block: 'center' })
  }, [hasFocus, focusNoteId])
  useEffect(() => {
    if (target) {
      document.getElementById(`journal-day-${target.day}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [target])

  if (weeks.length === 0) {
    return (
      <EmptyState variant="tip" className="journal-empty">
        No notes yet. A line a day is plenty: each month of them becomes a summary, and those this role's description
        for your CVs.
      </EmptyState>
    )
  }
  return (
    <>
      {shown.map((week) => {
        const title = sayWeek(week.monday)
        const range = weekRange(week.monday)
        return (
          <section key={week.monday} className="journal-week" aria-labelledby={`journal-week-${week.monday}`}>
            <h3 id={`journal-week-${week.monday}`}>
              {title}
              {title !== range && <span> {range}</span>}
              <span className="journal-week-count">
                {week.days.length} {week.days.length === 1 ? 'day' : 'days'}
              </span>
            </h3>
            <ol>
              {week.days.map((day) => (
                <Day
                  key={day.day}
                  roleId={roleId}
                  day={day}
                  focusNoteId={focusNoteId}
                  freshNoteId={freshNoteId}
                  onChanged={onChanged}
                />
              ))}
            </ol>
          </section>
        )
      })}
      {shown.length < weeks.length && (
        <button type="button" className="journal-more" onClick={onMore}>
          Show earlier notes
        </button>
      )}
    </>
  )
}
