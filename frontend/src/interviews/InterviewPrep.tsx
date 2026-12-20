import { useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { type Application, applicationsApi, roundLabel } from '../applications/api.ts'
import { describeError } from '../cv/api.ts'
import { CompanyTagBadge } from '../companies/CompanyTag.tsx'
import BookmarkRibbon from '../shell/BookmarkRibbon.tsx'
import { pageHref } from '../shell/nav.ts'
import LoadingState from '../shell/LoadingState.tsx'
import SaveSlide, { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'
import { prepHref, prepReturn } from './prepReturn.ts'
import { type Round, interviewRounds } from './interviewRounds.ts'
import PrepSheet from './PrepSheet.tsx'
import RegeneratePrep from './RegeneratePrep.tsx'
import RoundTypePicker from './RoundTypePicker.tsx'

type Props = {
  /** The application, once loaded. */
  application: Application | null
  /** Why the application could not be loaded, if it could not. */
  error: string | null
  roundId: number
  /** The application whose round it is (from the URL). */
  applicationId: number
  onOpenCompany: (companyId: string) => void
  onChange: (updated: Application) => void
}

/** The round's name, with a pencil beside it to change it. On a round to come without a type, which
 * its prep sheet depends on, the pencil's panel is open from the start. */
function RoundTitle({
  id,
  application,
  round: { event, index, held },
  onChange,
}: {
  id: string
  application: Application
  round: Round
  onChange: (updated: Application) => void
}) {
  const { state, track } = useSaveState()
  const [error, setError] = useState<string | null>(null)
  // As the view opened: clearing the name later does not open the panel again.
  const [untyped] = useState(!held && !event.title.trim())

  const save = (title: string) => {
    setError(null)
    track(applicationsApi.updateEvent(application.id, event.id, { title })).then(onChange, (e) =>
      setError(describeError(e)),
    )
  }

  return (
    <>
      <div className="iv-prep-title">
        <SaveSlide state={state}>
          <h2 id={id}>{roundLabel(event, index)}</h2>
        </SaveSlide>
        <SaveAnnouncement state={state} />
        <RoundTypePicker
          title={event.title}
          defaultName={`Round ${index + 1}`}
          defaultOpen={untyped}
          onChange={save}
        />
      </div>
      {error && (
        <p className="error" role="alert">
          Not saved: {error}
        </p>
      )}
    </>
  )
}

/** The Prepare view of an interview round (`#/interviews/<application>/<round>`), opened from
 * a round on its interview card or in its application: the round, then its prep sheet. */
export default function InterviewPrep({ application, error, roundId, applicationId, onOpenCompany, onChange }: Props) {
  // From the click on Regenerate until the new sheet is queued: nothing can be edited.
  const [regenerating, setRegenerating] = useState(false)
  // Edits being stored.
  const saves = useRef(new Set<Promise<unknown>>())
  const trackSave = <T,>(save: Promise<T>): Promise<T> => {
    saves.current.add(save)
    const done = () => saves.current.delete(save)
    save.then(done, done)
    return save
  }

  // Back to where it was opened from: an application's detail, or the Interviews list.
  const { href, toApplication } = prepReturn(prepHref(applicationId, roundId))
  const back = (
    <button type="button" className="secondary small detail-back" onClick={() => (window.location.hash = href)}>
      <ArrowLeft size={15} aria-hidden="true" /> {toApplication ? 'Back to the application' : 'Back to interviews'}
    </button>
  )
  if (!application) {
    return (
      <div className="detail-view">
        {back}
        {error ? <p className="detail-status">This interview does not exist (any more).</p> : <LoadingState variant="detail" />}
      </div>
    )
  }

  const { rounds } = interviewRounds(application)
  const round = rounds.find((r) => r.event.id === roundId)
  if (!round) {
    return (
      <div className="detail-view">
        {back}
        <p className="detail-status">This interview round does not exist (any more).</p>
      </div>
    )
  }

  const { event } = round
  const job = application.job

  return (
    <article className="detail-view iv-prep" aria-labelledby={`iv-prep-${event.id}`}>
      {back}
      <div className="detail-card iv-prep-card">
        <header className="iv-prep-head">
          <div className="iv-prep-round">
            <div className="iv-prep-job">
              {job.company_id != null && job.company ? (
                <CompanyTagBadge
                  companyId={job.company_id}
                  tag={job.company_tag}
                  name={job.company}
                  onOpenCompany={onOpenCompany}
                />
              ) : (
                job.company && <span className="muted">{job.company}</span>
              )}
              <a href={pageHref('interviews', application.id)}>{job.title ?? job.link}</a>
            </div>
            <span className="iv-current-eyebrow">
              Prepare · round {round.index + 1} of {rounds.length}
            </span>
            <RoundTitle
              key={event.id}
              id={`iv-prep-${event.id}`}
              application={application}
              round={round}
              onChange={onChange}
            />
          </div>
          <RegeneratePrep key={`regenerate-${event.id}`} application={application} event={event} saves={saves} busy={regenerating} onBusy={setRegenerating} onChange={onChange} />
          <BookmarkRibbon
            key={`bookmark-${event.id}`}
            label="Bookmark this round"
            bookmarked={event.bookmarked}
            onToggle={(bookmarked) => applicationsApi.updateEvent(application.id, event.id, { bookmarked }).then(onChange)}
          />
        </header>
        <PrepSheet key={event.id} application={application} event={event} held={round.held} locked={regenerating} trackSave={trackSave} onChange={onChange} />
      </div>
    </article>
  )
}
