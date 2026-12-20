import type { MonitorJob, MonitorSettings, MonitorSummary } from './api.ts'
import { clock, plural } from './format.ts'
import { useLlm } from '../llm/store.ts'

/** What the last check brought, as short counts. */
function results(s: MonitorSummary): string[] {
  const rejected = (s.outcomes.applied ?? 0) + (s.outcomes.mark_failed ?? 0)
  const steps = s.interview_steps?.outcomes ?? {}
  const interviews = (steps.applied ?? 0) + (steps.label_failed ?? 0)
  const retry = s.failed + (s.interview_steps?.failed ?? 0)
  const fresh = s.fetched - s.skipped
  return [
    fresh > 0 ? plural(fresh, 'new email') : 'no new email',
    rejected > 0 && plural(rejected, 'rejection'),
    interviews > 0 && plural(interviews, 'interview plan'),
    retry > 0 && `${retry} to retry`,
  ].filter((r) => r !== false)
}

const TITLE = {
  on: 'Watching your inbox',
  failing: 'The last check failed',
  paused: 'Paused',
  off: 'Not watching',
}

type Props = {
  settings: MonitorSettings
  job: MonitorJob | null
  running: boolean
  onToggle: (enabled: boolean) => void
  onRun: () => void
}

/** Is it on, when did it look, what did it find; with the switch and "Check now". */
export default function MonitorStatus({ settings, job, running, onToggle, onRun }: Props) {
  const llm = useLlm()
  const { enabled, configured } = settings
  const blocked = !configured ? 'Finish the setup below to go on.' : llm.message
  const failed =
    settings.last_status === 'failed' ? settings.last_error : job?.status === 'failed' ? job.error : null
  const state = !enabled ? 'off' : blocked ? 'paused' : failed ? 'failing' : 'on'
  const next = settings.next_run_at
  const soon = !next || new Date(next) <= new Date()

  return (
    <section className={`cs-card gm-status ${state}`} aria-labelledby="gm-status-title">
      <div className="gm-status-main">
        <h2 id="gm-status-title">
          <span className="gm-light" aria-hidden="true" />
          {TITLE[state]}
        </h2>
        {blocked && <p>{blocked}</p>}
        <p className="gm-times" role="status">
          {running ? (
            <span>
              <span className="spinner" aria-hidden="true" /> Checking…
            </span>
          ) : (
            <span>
              {settings.last_run_at ? (
                <>
                  Last check <b>{clock(settings.last_run_at)}</b>
                  {settings.last_status === 'ok' &&
                    settings.last_summary &&
                    `: ${results(settings.last_summary).join(', ')}`}
                </>
              ) : (
                'No checks yet'
              )}
            </span>
          )}
          {(state === 'on' || state === 'failing') && !running && (
            <span>
              Next <b>{soon ? 'any moment' : clock(next)}</b>
            </span>
          )}
        </p>
        {failed && !running && <p className="error">{failed}</p>}
      </div>
      <div className="gm-actions">
        <button type="button" disabled={!configured || running || !llm.available} onClick={onRun}>
          Check now
        </button>
        {enabled ? (
          <button type="button" className="secondary" onClick={() => onToggle(false)}>
            Turn off
          </button>
        ) : (
          <button type="button" className="primary" onClick={() => onToggle(true)}>
            Turn on
          </button>
        )}
      </div>
    </section>
  )
}
