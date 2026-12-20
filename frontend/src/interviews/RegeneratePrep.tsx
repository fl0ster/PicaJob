import type { RefObject } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  type Application,
  type ApplicationEvent,
  type PlannedRound,
  type PrepSheet,
  applicationsApi,
} from '../applications/api.ts'
import { describeError } from '../cv/api.ts'
import { useLlm } from '../llm/store.ts'

/** The user changed, removed or added something since the sheet was made. */
const isEdited = (sheet: PrepSheet) =>
  sheet.edited ||
  sheet.own_questions.length > 0 ||
  Object.keys(sheet.answers).length > 0 ||
  Object.entries(sheet.questions).some(([original, wording]) => wording !== original)

/** Makes a round's prep sheet again from scratch: a circled icon, beside the pencil in the Prepare
 * view's header, with a spinner while one is made. It is there once the user
 * edited the sheet (also of a held round) or something it was made from changed; shows nothing before. */
export default function RegeneratePrep({
  application,
  event,
  saves,
  busy,
  onBusy,
  onError,
  onChange,
}: {
  application: Application
  event: ApplicationEvent | PlannedRound
  /** Edits to the sheet being stored. */
  saves: RefObject<Set<Promise<unknown>>>
  /** The new sheet is being asked for. */
  busy: boolean
  onBusy: (busy: boolean) => void
  /** Why it could not be asked for; `null` as it is asked for again. */
  onError: (message: string | null) => void
  onChange: (updated: Application) => void
}) {
  const sheet = event.prep_sheet
  const llm = useLlm()
  if (!sheet?.text) return null
  const working = busy || sheet.status === 'queued'
  const edited = isEdited(sheet)
  // Without a type there is nothing to make it for.
  if (!working && (!event.title.trim() || (!edited && sheet.changed.length === 0))) return null

  const regenerate = () => {
    // Clicking the button leaves the text being edited, which may still be on its way.
    const pending = [...saves.current]
    if ((edited || pending.length > 0) && !window.confirm('Regenerate? Your custom edits will be removed.')) return
    onBusy(true)
    onError(null)
    Promise.allSettled(pending)
      .then(() => applicationsApi.makePrepSheet(application.id, event.id))
      .then(onChange)
      .catch((e) => onError(describeError(e)))
      .finally(() => onBusy(false))
  }

  const status = busy || sheet.replacing ? 'Regenerating…' : 'Updating…'
  return (
    <>
      <button
        type="button"
        className="app-icon-btn"
        onClick={regenerate}
        disabled={working || !llm.available}
        title={working ? status : (llm.message ?? 'Regenerate the prep sheet')}
        aria-label="Regenerate the prep sheet"
      >
        {working ? <span className="spinner" aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
      </button>
      <span className="sr-only" role="status">
        {working && status}
      </span>
    </>
  )
}
