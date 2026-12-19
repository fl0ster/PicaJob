import { BellRing, Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import '../interviews/interviews.css'
import '../companies/tags.css'
import CompanyDialog from '../companies/CompanyDialog.tsx'
import { type Crumb, pageHref } from '../shell/nav.ts'
import { CardOpenButton } from '../shell/OpenChevron.tsx'
import { openOnClick } from '../shell/openOnClick.ts'
import { useDetailScroll } from '../shell/useDetailScroll.ts'
import './work-history.css'
import './journal.css'
import { daysAgo, isCurrentPosition, today, type WorkHistoryEntry } from './api.ts'
import { asDate, byDay, lastDay, loggedDays, rhythm, shortDay } from './journalDays.ts'
import { useJournal, useWorkHistory } from './queries.ts'
import { Organisation } from './EntryDetail.tsx'
import JournalComposer from './JournalComposer.tsx'
import JournalView from './JournalView.tsx'
import EmptyState from '../mascot/EmptyState.tsx'
import ErrorState from '../mascot/ErrorState.tsx'
import LoadingState from '../shell/LoadingState.tsx'

type Props = {
  /** The position whose journal is open (`#/employment/<id>`). */
  detailId?: string | null
  /** A note of that journal to show (`#/employment/<id>/<note id>`, e.g. cited by a prep sheet). */
  noteId?: string | null
  onOpen: (id: number) => void
  onBack: () => void
  onCrumbsChange: (crumbs: Crumb[]) => void
}

/** The positions currently held, one card each (styled like the interview cards), each with
 * its work journal: its day to log and the latest ones, and the full journal a click on the card away. */
export default function EmploymentPage({ detailId = null, noteId = null, onOpen, onBack, onCrumbsChange }: Props) {
  const query = useWorkHistory()
  const entries = query.data ?? null
  // Company popup: its tag and application stats.
  const [companyId, setCompanyId] = useState<string | null>(null)
  const openId = detailId != null ? Number(detailId) : null
  const open = openId != null ? entries?.find((e) => e.id === openId && e.kind === 'job') : undefined
  useDetailScroll(openId != null)

  const crumb = open?.role
  useEffect(() => {
    onCrumbsChange(crumb ? [{ label: crumb }] : [])
  }, [crumb, onCrumbsChange])
  useEffect(() => () => onCrumbsChange([]), [onCrumbsChange])

  if (!entries) {
    if (query.error && !query.isFetching) {
      return <ErrorState errors={`Could not load your employment: ${query.error.message}`} onRetry={() => query.refetch()} />
    }
    return <LoadingState variant="detail" />
  }

  const companyDialog = companyId != null && (
    <CompanyDialog key={companyId} companyId={companyId} onClose={() => setCompanyId(null)} />
  )

  if (openId != null) {
    if (open) {
      const focus = noteId != null && /^\d+$/.test(noteId) ? Number(noteId) : null
      return (
        <>
          {/* Each note opened by a link starts anew, at that note. */}
          <JournalView key={`${open.id}/${focus ?? ''}`} role={open} focusNoteId={focus} onOpenCompany={setCompanyId} onBack={onBack} />
          {companyDialog}
        </>
      )
    }
    return (
      <p className="muted">
        This position no longer exists.{' '}
        <button type="button" className="secondary small" onClick={onBack}>
          Back to journals
        </button>
      </p>
    )
  }

  const current = entries.filter(isCurrentPosition)
  if (current.length === 0) {
    return (
      <EmptyState>
        No current position to keep a journal for. Accept an offer, or add a role without an end date in My Career, and it
        shows up here.
      </EmptyState>
    )
  }

  return (
    <>
      <ul className="iv-grid">
        {current.map((role) => (
          <li key={role.id}>
            <JournalCard role={role} onOpen={() => onOpen(role.id)} onOpenCompany={setCompanyId} />
          </li>
        ))}
      </ul>
      {companyDialog}
    </>
  )
}

/** How many earlier logged days a card lists, at most: it shows as many as there is room for. */
const LATEST = 8

function JournalCard({
  role,
  onOpen,
  onOpenCompany,
}: {
  role: WorkHistoryEntry
  onOpen: () => void
  onOpenCompany: (companyId: string) => void
}) {
  const [day, setDay] = useState(() => lastDay(role))
  // A journal that fails to load shows no notes; logging works all the same.
  const notes = useJournal(role.id).data?.entries
  const logged = loggedDays(role, notes)
  const steady = rhythm(role, logged)
  // Today's notes stand in the box beside them.
  const latest = byDay(notes ?? []).filter((d) => d.day !== today()).slice(0, LATEST)

  return (
    <article
      className={`iv-card journal-overview clickable-card${role.journal_overdue ? ' overdue' : ''}`}
      onClick={openOnClick(onOpen)}
    >
      <header className="iv-card-head">
        <div className="iv-card-title">
          <h3 className="employment-role item-title">{role.role}</h3>
          <div className="iv-card-meta">
            <Organisation entry={role} onOpenCompany={onOpenCompany} />
            {role.journal_overdue ? (
              <span className="journal-due" title="No journal note for a week or more">
                <BellRing size={14} aria-hidden="true" />
                {role.last_journal_on ? (
                  <span>
                    Last entry{' '}
                    <time
                      dateTime={role.last_journal_on}
                      title={asDate(role.last_journal_on).toLocaleDateString(undefined, { dateStyle: 'full' })}
                    >
                      {daysAgo(role.last_journal_on)}
                    </time>
                  </span>
                ) : (
                  <span>No journal entries yet</span>
                )}
              </span>
            ) : (
              steady && <span>{steady}</span>
            )}
          </div>
        </div>
        <CardOpenButton label={`Open the journal of ${role.role}`} onOpen={onOpen} />
      </header>
      <div className="iv-card-body">
        {/* First in the document, so it comes first on phones and to screen readers. */}
        <JournalComposer
          role={role}
          logged={logged}
          day={day}
          onDayChange={setDay}
          notes={notes?.filter((n) => n.logged_on === day)}
        />
        {(notes ? latest.length > 0 : role.journal_count > 0) && (
          <div className="iv-card-side">
            <div className="iv-stepper-wrap">
              <ol className="iv-stepper cut-bottom" aria-label={`Earlier days in the journal of ${role.role}`}>
                {latest.map(({ day: logDay, notes: [note, ...more] }) => (
                  <li key={logDay} className="iv-step is-held is-done">
                    <span className="iv-step-dot" aria-hidden="true">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    <a className="iv-step-label" href={`${pageHref('employment', role.id)}/${note.id}`}>
                      <time className="iv-step-name" dateTime={logDay}>
                        {shortDay(logDay)}
                      </time>
                      <span className="journal-log">{note.body}</span>
                      {more.length > 0 && <small>and {more.length} more</small>}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
