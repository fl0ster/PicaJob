import { ArrowLeft, BriefcaseBusiness, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import '../applications/applications.css'
import '../jobs/jobs.css'
import '../shell/sheet.css'
import './journal.css'
import { shortReason, useLlmStatus } from '../llm/store.ts'
import ErrorState from '../mascot/ErrorState.tsx'
import Calendar from '../shell/Calendar.tsx'
import LoadingState from '../shell/LoadingState.tsx'
import { pageHref } from '../shell/nav.ts'
import { journalApi, WORK_HISTORY_CHANGED, type WorkHistoryEntry } from './api.ts'
import { Organisation } from './EntryDetail.tsx'
import JournalComposer from './JournalComposer.tsx'
import { lastDay, loggedDays, rhythm } from './journalDays.ts'
import JournalNotes from './JournalNotes.tsx'
import JournalSummary, { SkillPills } from './JournalSummary.tsx'
import { setJournal, useJournal } from './queries.ts'
import { formatMonth } from './timeline-model.ts'

/** How often the view checks on a refresh running on the worker, in ms. */
const POLL_INTERVAL = 2_000

/** How many weeks of notes show at first, and how many more each time. */
const WEEKS = 6

const PANES = [
  { key: 'summary', label: 'Summary' },
  { key: 'notes', label: 'Notes' },
] as const
type Pane = (typeof PANES)[number]['key']

/**
 * The work journal of a position: the notes logged on it (kept as written) and the truthful,
 * polished monthly log and description the LLM builds from them. Whatever is out of date is
 * regenerated on the worker when the journal is opened. Laid out like the application view: the
 * notes and what is built from them on the sheet, the days logged and the skills left of it.
 */
export default function JournalView({
  role,
  focusNoteId = null,
  onOpenCompany,
  onBack,
}: {
  role: WorkHistoryEntry
  /** A note to scroll to and highlight (cited by an interview prep sheet). */
  focusNoteId?: number | null
  onOpenCompany: (companyId: string) => void
  onBack: () => void
}) {
  const roleId = role.id
  // Shown from the cache straight away (e.g. the Employment card's copy), reloaded on entry and
  // after changes, and polled while the worker is regenerating the summaries.
  const query = useJournal(roleId, POLL_INTERVAL)
  const journal = query.data ?? null
  /** Asking the worker to regenerate the journal failed. */
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const error = query.error?.message ?? refreshError
  const refreshing = journal?.refreshing ?? false

  // Whether the LLM can summarise: unknown (null) until its status loads. Notes are logged
  // and edited either way; the summaries wait until AI features are available again.
  const llmStatus = useLlmStatus()
  const llmReady = llmStatus?.available ?? null
  const paused = llmStatus && !llmStatus.available ? shortReason(llmStatus) : null

  // Reads the journal as stored and, when something is out of date and the LLM is available,
  // asks the worker to regenerate it (lazily: on opening, after a change and once the LLM is
  // back, never from the polling, so a refresh that leaves things stale is not retried in a
  // loop). Joins a load already running instead of starting another.
  const load = () =>
    query.refetch({ cancelRefetch: false }).then(({ data: current }) => {
      if (!current || !llmReady || !current.stale || current.refreshing) return
      return journalApi.refresh(roleId).then(
        (fresh) => {
          setJournal(roleId, fresh)
          setRefreshError(null)
        },
        (err: Error) => setRefreshError(err.message),
      )
    })

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on opening and once the LLM's availability is known or changes
  }, [roleId, llmReady])

  // A refresh finished: the role's description and the menu counts may have changed.
  const wasRefreshing = useRef(false)
  useEffect(() => {
    if (wasRefreshing.current && !refreshing) window.dispatchEvent(new Event(WORK_HISTORY_CHANGED))
    wasRefreshing.current = refreshing
  }, [refreshing])

  const id = useId()
  // The notes when a link leads to one of them, and while there is nothing to sum up yet.
  const [pane, setPane] = useState<Pane>(focusNoteId != null || role.journal_count === 0 ? 'notes' : 'summary')
  const [weeks, setWeeks] = useState(WEEKS)
  const [day, setDay] = useState(() => lastDay(role))
  const [freshNoteId, setFreshNoteId] = useState<number | null>(null)
  /** The logged day picked last in the calendar, to bring its notes into view. */
  const [target, setTarget] = useState<{ day: string } | null>(null)
  const textBox = useRef<HTMLTextAreaElement>(null)

  const logged = loggedDays(role, journal?.entries)
  const steady = rhythm(role, logged)

  /** From the calendar: to the day's notes or, as it has none, to writing one. */
  const goTo = (picked: string) => {
    setPane('notes')
    setDay(picked)
    if (logged.has(picked)) setTarget({ day: picked })
    else
      requestAnimationFrame(() => {
        textBox.current?.focus({ preventScroll: true })
        textBox.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      })
  }

  const loadError = (
    <ErrorState
      errors={error && `Could not load the journal: ${error}`}
      onRetry={() => {
        setRefreshError(null)
        void load()
      }}
      variant={journal ? 'inline' : 'page'}
    />
  )

  return (
    <article className="detail-view journal-view" aria-labelledby={`journal-${roleId}`}>
      <button type="button" className="secondary small detail-back" onClick={onBack}>
        <ArrowLeft size={15} aria-hidden="true" /> Back to journals
      </button>

      <div className="detail-card">
        <header className="journal-head">
          <div>
            <h2 id={`journal-${roleId}`}>{role.role}</h2>
            <div className="wh-meta">
              <Organisation entry={role} onOpenCompany={onOpenCompany} />
              <span>
                {formatMonth(role.date_start)} – {role.date_end ? formatMonth(role.date_end) : 'present'}
              </span>
            </div>
          </div>
          <a className="button secondary" href={pageHref('work-history', roleId)}>
            <BriefcaseBusiness size={14} aria-hidden="true" /> Career entry <ChevronRight size={14} aria-hidden="true" />
          </a>
        </header>

        <div className="app-detail">
          <div className="app-main">
            <section className="sheet app-sheet" aria-label="Journal">
              <header className="sheet-head">
                <div className="sheet-tabs">
                  <div className="segmented" role="tablist" aria-label="Journal">
                    {PANES.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        role="tab"
                        id={`${id}-${p.key}`}
                        className={p.key === pane ? 'tab active' : 'tab'}
                        aria-selected={p.key === pane}
                        onClick={() => setPane(p.key)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="journal-progress" role="status">
                  {refreshing && (
                    <>
                      <span className="spinner" aria-hidden="true" /> Summarising your notes…
                    </>
                  )}
                </p>
              </header>

              {/* Kept mounted while the summary shows, so a note being written survives. */}
              <div hidden={pane !== 'notes'} className="journal-pane" role="tabpanel" aria-labelledby={`${id}-notes`}>
                <div className="journal-card journal-today">
                  <JournalComposer
                    role={role}
                    logged={logged}
                    day={day}
                    onDayChange={setDay}
                    field={textBox}
                    onSaved={(note) => {
                      setFreshNoteId(note.id)
                      void load()
                    }}
                  />
                </div>
                {loadError}
                {journal ? (
                  <JournalNotes
                    roleId={roleId}
                    notes={journal.entries}
                    weeks={weeks}
                    onMore={() => setWeeks((n) => n + WEEKS)}
                    focusNoteId={focusNoteId}
                    freshNoteId={freshNoteId}
                    target={target}
                    onChanged={() => void load()}
                  />
                ) : (
                  !error && <LoadingState />
                )}
              </div>
              {pane === 'summary' && (
                <div className="journal-pane" role="tabpanel" aria-labelledby={`${id}-summary`}>
                  {loadError}
                  {journal ? (
                    <JournalSummary journal={journal} paused={paused} onShowMonth={goTo} />
                  ) : (
                    !error && <LoadingState />
                  )}
                </div>
              )}
            </section>
          </div>

          <aside className="app-side journal-side" aria-label="Days and skills">
            <section className="app-section" aria-labelledby={`${id}-days`}>
              <h3 id={`${id}-days`}>Days logged</h3>
              <Calendar
                inline
                value={day}
                min={role.date_start}
                max={lastDay(role)}
                marked={logged}
                markedLabel="logged"
                onPick={goTo}
              />
              {steady && <p className="journal-rhythm">{steady}</p>}
            </section>
            {journal && journal.journal_tech.length > 0 && (
              <section className="app-section" aria-labelledby={`${id}-skills`}>
                <h3 id={`${id}-skills`}>Skills</h3>
                <SkillPills names={journal.journal_tech} label="Skills from your journal" />
              </section>
            )}
          </aside>
        </div>
      </div>
    </article>
  )
}
