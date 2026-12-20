import { useEffect, useRef, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import EmptyState from '../mascot/EmptyState.tsx'
import EditableText from '../shell/EditableText.tsx'
import { leaveText } from '../shell/leaveText.ts'
import SaveMark from '../shell/SaveMark.tsx'
import { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'
import { journalApi, type JournalNote, today } from './api.ts'
import { asDate, byWeek, type NoteDay, sayWeek, shortDay, weekOf, weekRange } from './journalDays.ts'

/** One raw note. The pencil makes it a field and shows the bin; leaving it saves, Escape cancels.
 * Emptying it changes nothing, as a note goes away only by the bin. */
function Note({
  roleId,
  note,
  mark,
  onChanged,
}: {
  roleId: number
  note: JournalNote
  /** `focused`: a link opened the journal at it; `fresh`: just logged. */
  mark: 'focused' | 'fresh' | null
  onChanged: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { state, track } = useSaveState()
  const text = useRef<HTMLDivElement>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  const escaped = useRef(false)
  const lastSave = useRef<Promise<unknown>>(Promise.resolve())

  // The caret goes to the end, to write on from there.
  useEffect(() => {
    const field = editing && text.current?.querySelector('.editable-text')
    if (!field) return
    const selection = window.getSelection()
    selection?.selectAllChildren(field)
    selection?.collapseToEnd()
  }, [editing])

  const done = () => {
    leaveText()
    setEditing(false)
  }
  const remove = () => {
    done()
    if (!window.confirm('Delete this note? Its month will be summarised again without it.')) return
    setError(null)
    // After a save under way, which would otherwise look for a note that is gone.
    track(lastSave.current.catch(() => {}).then(() => journalApi.remove(roleId, note.id))).then(
      onChanged,
      (err: Error) => setError(err.message),
    )
  }

  return (
    <li
      id={`journal-note-${note.id}`}
      className={`journal-note${mark ? ` ${mark}` : ''}`}
      // Seen before the text, which leaves itself on Escape.
      onKeyDownCapture={(e) => {
        escaped.current = e.key === 'Escape'
      }}
      onBlur={(e) => {
        // Not while the focus only moves on to the bin or the pencil.
        if (!editing || e.currentTarget.contains(e.relatedTarget)) return
        setEditing(false)
        if (escaped.current) pencil.current?.focus()
      }}
    >
      <div ref={text} className="journal-note-text">
        <EditableText
          className="boxed"
          value={note.body}
          label={`Note of ${shortDay(note.logged_on)}`}
          placeholder="Leave it empty to keep the note as it was"
          disabled={!editing}
          autoFocus={editing}
          onSave={(body) => {
            const save = track(journalApi.update(roleId, note.id, { body }))
            lastSave.current = save
            return save.then(onChanged)
          }}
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
      <div className="journal-note-actions">
        {editing && (
          <button
            type="button"
            className="icon-button edit-pen edit-delete"
            // The focus stays in the text until the click, as leaving it would hide the bin.
            onMouseDown={(e) => e.preventDefault()}
            onClick={remove}
            title="Delete note"
            aria-label={`Delete the note of ${shortDay(note.logged_on)}`}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        )}
        <button
          ref={pencil}
          type="button"
          className="icon-button edit-pen"
          // While editing, pressing it only finishes: the text must not be left before the click.
          onMouseDown={editing ? (e) => e.preventDefault() : undefined}
          onClick={editing ? done : () => setEditing(true)}
          title={editing ? 'Save' : 'Edit'}
          aria-label={`${editing ? 'Save' : 'Edit'} the note of ${shortDay(note.logged_on)}`}
        >
          <SaveMark state={state}>
            <Pencil size={16} />
          </SaveMark>
        </button>
        <SaveAnnouncement state={state} />
      </div>
    </li>
  )
}

/** A day of the diary: its date on the left, its notes beside it. */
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
  const date = asDate(day)
  return (
    <li id={`journal-day-${day}`} className={`journal-day${day === today() ? ' today' : ''}`}>
      <time dateTime={day} title={date.toLocaleDateString(undefined, { dateStyle: 'full' })}>
        {date.toLocaleDateString(undefined, { weekday: 'short' })}
        <strong>{date.getDate()}</strong>
      </time>
      <ul>
        {notes.map((note) => (
          <Note
            key={note.id}
            roleId={roleId}
            note={note}
            mark={note.id === focusNoteId ? 'focused' : note.id === freshNoteId ? 'fresh' : null}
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
