import { CalendarCheck, Mail, MailX, TriangleAlert } from 'lucide-react'
import type { ProcessedMail } from './api.ts'
import { clock, plural } from './format.ts'
import EmptyState from '../mascot/EmptyState.tsx'
import { pageHref } from '../shell/nav.ts'

type MailKind = 'rejection' | 'interview' | 'other' | 'error'
type Tone = 'done' | 'attention' | 'none'

const ICON = { rejection: MailX, interview: CalendarCheck, other: Mail, error: TriangleAlert }

const KIND_LABEL: Record<MailKind, string> = {
  rejection: 'Rejection',
  interview: 'Interview steps',
  other: 'Other',
  error: 'Check failed',
}

const NOT_MATCHED: Record<string, string> = {
  extraction_failed: 'Company not found in the mail',
  no_match: 'No matching application',
  ambiguous: 'Several applications match',
}

const FAILED = 'Check failed, will retry'
const NO_LABEL = ' (Gmail label not added)'

/** How a mail was classified and what the app did about it, in plain words. */
function describe(m: ProcessedMail): { kind: MailKind; result: string; tone: Tone; detail: string | null } {
  const check = m.interview
  if (m.outcome === 'error') return { kind: 'error', result: FAILED, tone: 'attention', detail: m.error }
  if (m.outcome !== 'not_rejection') {
    const done = m.outcome === 'applied' || m.outcome === 'mark_failed'
    const result = done
      ? `Marked rejected${m.outcome === 'mark_failed' ? NO_LABEL : ''}`
      : (NOT_MATCHED[m.outcome] ?? m.outcome)
    return { kind: 'rejection', result, tone: done ? 'done' : 'attention', detail: done ? null : m.error }
  }
  if (!check || check.outcome === 'no_steps') return { kind: 'other', result: 'Left alone', tone: 'none', detail: null }
  if (check.outcome === 'error') return { kind: 'error', result: FAILED, tone: 'attention', detail: check.error }
  if (check.outcome === 'applied' || check.outcome === 'label_failed') {
    const label = check.outcome === 'label_failed' ? NO_LABEL : ''
    const result = `${plural(check.steps?.length ?? 0, 'step')} added${label}`
    return { kind: 'interview', result, tone: 'done', detail: null }
  }
  if (check.outcome === 'has_steps')
    return { kind: 'interview', result: 'Application already has steps', tone: 'none', detail: null }
  return { kind: 'interview', result: NOT_MATCHED[check.outcome] ?? check.outcome, tone: 'attention', detail: check.error }
}

/** "Acme HR" of "Acme HR <hr@acme.com>"; the address when there is no name. */
const senderName = (sender: string) => sender.replace(/\s*<[^>]*>\s*$/, '').replace(/^"|"$/g, '') || sender

function MailRow({ mail: m }: { mail: ProcessedMail }) {
  const { kind, result, tone, detail } = describe(m)
  const Icon = ICON[kind]
  // Each check reads the company itself: prefer the one that classified the mail.
  const primary = kind === 'interview' ? m.interview : m
  const company = primary?.company || m.company || m.interview?.company
  const role = primary?.role || m.role || m.interview?.role
  const steps = kind === 'interview' && tone === 'done' ? (m.interview?.steps ?? []) : []
  return (
    <li className="gm-mail">
      <span className={`gm-mail-icon ${kind}`} title={KIND_LABEL[kind]}>
        <Icon size={17} aria-hidden="true" />
        <span className="sr-only">{KIND_LABEL[kind]}</span>
      </span>
      <div className="gm-mail-main">
        <div className="gm-mail-subject">{m.subject || '(no subject)'}</div>
        <div className="muted">
          <span title={m.sender}>{senderName(m.sender)}</span> · <time>{clock(m.received_at ?? m.created_at)}</time>
        </div>
      </div>
      <div className="gm-mail-outcome">
        <div className={`gm-result ${tone}`}>{result}</div>
        {primary?.application_id != null && primary.application_title ? (
          <a href={pageHref('applications', primary.application_id)}>{primary.application_title}</a>
        ) : (
          company && <div className="muted">{[role, company].filter(Boolean).join(' @ ')}</div>
        )}
        {detail && <div className="muted">{detail}</div>}
        {steps.length > 0 && (
          <details>
            <summary>Show steps</summary>
            <ol>
              {steps.map((s) => (
                <li key={s.number}>
                  {s.title}
                  {s.duration_minutes != null && ` · ${s.duration_minutes} min`}
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </li>
  )
}

const Mails = ({ mails }: { mails: ProcessedMail[] }) => (
  <ul className="gm-mails">
    {mails.map((m) => (
      <MailRow key={m.id} mail={m} />
    ))}
  </ul>
)

/** What the monitor did, newest first; mails it left alone are folded away. */
export default function Activity({ mails }: { mails: ProcessedMail[] }) {
  const news = mails.filter((m) => describe(m).tone !== 'none')
  const rest = mails.filter((m) => describe(m).tone === 'none')
  return (
    <section className="cs-card" aria-labelledby="gm-activity-title">
      <header className="cs-card-head">
        <h3 id="gm-activity-title">Recent mail</h3>
      </header>
      {news.length > 0 ? (
        <Mails mails={news} />
      ) : (
        <EmptyState variant="inline">{mails.length > 0 ? 'Nothing to update so far.' : 'No mail checked yet.'}</EmptyState>
      )}
      {rest.length > 0 && (
        <details className="gm-rest">
          <summary>{plural(rest.length, 'email')} left alone</summary>
          <Mails mails={rest} />
        </details>
      )}
    </section>
  )
}
