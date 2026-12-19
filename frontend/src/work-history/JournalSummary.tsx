import { ShieldAlert } from 'lucide-react'
import EmptyState from '../mascot/EmptyState.tsx'
import MagpieSays from '../mascot/MagpieSays.tsx'
import { pageHref } from '../shell/nav.ts'
import type { Journal, JournalMonth } from './api.ts'
import { asDate } from './journalDays.ts'

const monthTitle = (iso: string) => asDate(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export function SkillPills({ names, label }: { names: string[]; label: string }) {
  if (names.length === 0) return null
  return (
    <ul className="job-tech journal-tech" aria-label={label}>
      {names.map((name) => (
        <li key={name} className="badge job-tech-pill">
          {name}
        </li>
      ))}
    </ul>
  )
}

/** A month: what its notes add up to, and the way to them. */
function Month({
  month,
  notes,
  refreshing,
  onShowNotes,
}: {
  month: JournalMonth
  /** How many notes it has. */
  notes: number
  refreshing: boolean
  onShowNotes: () => void
}) {
  const title = monthTitle(month.month)
  return (
    <section className="journal-card" aria-labelledby={`journal-month-${month.month}`}>
      <header>
        <h3 id={`journal-month-${month.month}`}>{title}</h3>
        <button type="button" className="small" onClick={onShowNotes} aria-label={`Show the notes of ${title}`}>
          {notes} {notes === 1 ? 'note' : 'notes'}
        </button>
      </header>
      {month.summary && (
        <>
          <p>{month.summary}</p>
          {month.accomplishments.length > 0 && (
            <ul className="journal-accomplishments">
              {month.accomplishments.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <SkillPills names={month.tech} label={`Skills in ${title}`} />
        </>
      )}
      {month.failed ? (
        <p className="journal-hint">
          <ShieldAlert size={14} aria-hidden="true" />
          {month.summary
            ? 'The summary of your latest notes did not pass the truthfulness check, so the previous one is kept. It will be tried again once you add or edit a note this month.'
            : 'No summary of these notes passed the truthfulness check. It will be tried again once you add or edit a note this month.'}
        </p>
      ) : !month.summary ? (
        <p className="journal-hint">{refreshing ? 'Summarising…' : 'Not summarised yet.'}</p>
      ) : (
        month.stale && !refreshing && <p className="journal-hint">Notes changed since this summary.</p>
      )}
    </section>
  )
}

/** What the LLM built from the notes: the role's description for CVs, and each month under it. */
export default function JournalSummary({
  journal,
  paused,
  onShowMonth,
}: {
  journal: Journal
  /** Why nothing can be summarised for now. */
  paused: string | null
  /** Shows the notes of a month, from its latest logged day. */
  onShowMonth: (day: string) => void
}) {
  const { refreshing, warnings } = journal
  const overrides = [journal.context_overridden && 'description', journal.tech_overridden && 'skills'].filter(Boolean)

  if (journal.months.length === 0) {
    return (
      <EmptyState variant="tip" className="journal-empty">
        Log a few notes first. Each month of them is summarised here, and the months become this role's description for
        your CVs.
      </EmptyState>
    )
  }
  return (
    <>
      {paused && journal.stale && <p className="journal-hint">Summaries wait for new notes: {paused}.</p>}
      {warnings.length > 0 && (
        <ul className="journal-warnings" role="status">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {journal.context_failed && !refreshing && warnings.length === 0 && (
        <p className="journal-hint">
          <ShieldAlert size={14} aria-hidden="true" /> No role description could be built from these notes
          {journal.journal_context ? ', so the previous one is kept' : ''}. It will be tried again once your notes
          change.
        </p>
      )}
      {journal.journal_context && (
        <section className="journal-card" aria-labelledby={`journal-context-${journal.role_id}`}>
          <header>
            <h3 id={`journal-context-${journal.role_id}`}>Role description</h3>
          </header>
          <p>{journal.journal_context}</p>
          <MagpieSays compact>
            I built this only from your notes and checked it against them.{' '}
            {overrides.length > 0 ? (
              <>
                Overridden by your own {overrides.join(' and ')} in{' '}
                <a href={pageHref('work-history', journal.role_id)}>My Career</a>; clear it there to use the journal's
                version.
              </>
            ) : (
              'It goes into your CVs and work history while you have not written your own.'
            )}
          </MagpieSays>
        </section>
      )}
      {journal.months.map((month) => {
        const notes = journal.entries.filter((n) => n.logged_on.slice(0, 7) === month.month.slice(0, 7))
        return (
          <Month
            key={month.month}
            month={month}
            notes={notes.length}
            refreshing={refreshing}
            onShowNotes={() => notes.length > 0 && onShowMonth(notes[0].logged_on)}
          />
        )
      })}
    </>
  )
}
