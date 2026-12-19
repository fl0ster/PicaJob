import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ChevronRight, CircleCheck, Plus, Send } from 'lucide-react'
import { addDays, composeNote, journalApi, today, type WorkHistoryEntry } from '../../work-history/api.ts'
import SuggestionPills from '../../work-history/SuggestionPills.tsx'
import WeekStrip from '../../work-history/WeekStrip.tsx'
import { pageHref } from '../../shell/nav.ts'
import { useLlmStatus } from '../../llm/store.ts'

/**
 * Quick daily check-in for the work journal of each position held now: the LLM's suggested
 * pills (drafted from the latest notes) toggle into the note, a one-line field adds the rest.
 * A logged day shrinks to one line. The full journal lives on the Employment page.
 */
export default function WorkJournalWidget({ positions }: { positions: WorkHistoryEntry[] }) {
  const llmReady = useLlmStatus()?.available ?? false
  /** Positions whose missing suggestions were already asked for (once per visit). */
  const asked = useRef(new Set<number>())

  // Notes logged before suggestions existed: have the worker draft them (they show next visit).
  useEffect(() => {
    if (!llmReady) return // unknown yet, or AI features off: ask once they are available
    for (const role of positions) {
      if (role.journal_count > 0 && role.journal_suggestions.length === 0 && !asked.current.has(role.id)) {
        asked.current.add(role.id)
        journalApi.refresh(role.id).catch(() => {}) // no API key or queue: no pills, nothing to report
      }
    }
  }, [positions, llmReady])

  return (
    <section className="dash-card" aria-label="Journal">
      <ul className="quick-log-list">
        {positions.map((role) => (
          <QuickLogRow key={role.id} role={role} showRole={positions.length > 1} />
        ))}
      </ul>
    </section>
  )
}

/** `showRole`: name the role too, to tell several positions apart. */
function QuickLogRow({ role, showRole }: { role: WorkHistoryEntry; showRole: boolean }) {
  const now = today()
  const yesterday = addDays(now, -1)
  const canBackdate = yesterday >= role.date_start
  const [day, setDay] = useState(now)
  const [picked, setPicked] = useState<string[]>([])
  const [extra, setExtra] = useState('')
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const logged = new Set(role.journal_recent_days)
  const done = logged.has(day) && !adding
  const dayWord = day === now ? 'today' : 'yesterday'
  const body = composeNote(
    role.journal_suggestions.filter((s) => picked.includes(s)),
    extra,
  )
  const inputId = `quick-log-${role.id}`

  const roleNote = showRole && <span className="quick-log-role"> {role.role}</span>

  const toggle = (s: string) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!body || saving) return
    setSaving(true)
    setError(null)
    try {
      await journalApi.add(role.id, body, day === now ? undefined : day)
      setPicked([])
      setExtra('')
      setAdding(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const dayToggle = canBackdate && (
          <div className="quick-log-day" role="group" aria-label="Day to log">
            {[
              [now, 'Today'],
              [yesterday, 'Yesterday'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={day === value}
                onClick={() => {
                  setDay(value)
                  setAdding(false)
                }}
              >
                {label}
              </button>
            ))}
          </div>
  )

  return (
    <li className="quick-log-row">
      <header className="quick-log-head">
        <h3 className="quick-log-title">
          {done ? (
            <>
              <CircleCheck size={20} aria-hidden="true" />
              <span>
                {day === now ? 'Today' : 'Yesterday'} at {role.employer} is logged{roleNote}
              </span>
            </>
          ) : (
            <span>
              What did you work on at {role.employer} {dayWord}?{roleNote}
            </span>
          )}
        </h3>
        {done && (
          <button type="button" className="quick-log-more" onClick={() => setAdding(true)}>
            <Plus size={14} aria-hidden="true" /> Add more
          </button>
        )}
        <div className="quick-log-when">
          {done && day !== now && dayToggle}
          <WeekStrip start={role.date_start} logged={logged} selected={day} />
          <a className="dash-link" href={pageHref('employment', role.id)}>
            Full journal
            <ChevronRight size={14} aria-hidden="true" />
          </a>
        </div>
      </header>

      {!done && (
        <form className="quick-log-form" onSubmit={submit}>
          {role.journal_suggestions.length > 0 && (
            <SuggestionPills suggestions={role.journal_suggestions.slice(0, 3)} picked={picked} onToggle={toggle} />
          )}
          <div className="quick-log-entry">
            <label htmlFor={inputId} className="sr-only">
              Work log for {role.role} at {role.employer}, {dayWord}
            </label>
            {dayToggle}
            <input
              id={inputId}
              type="text"
              value={extra}
              placeholder={
                role.journal_suggestions.length > 0 ? 'Anything else?' : 'A line is enough'
              }
              onChange={(e) => setExtra(e.target.value)}
              maxLength={2000}
              autoComplete="off"
            />
            <button type="submit" className="small" disabled={saving || !body}>
              <Send size={14} aria-hidden="true" /> {saving ? 'Saving…' : 'Log it'}
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </li>
  )
}
