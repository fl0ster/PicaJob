import { useState } from 'react'
import { Check } from 'lucide-react'
import { describeError } from '../cv/api.ts'
import { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'
import './notes.css'

type Props = {
  value: string
  onSave: (notes: string) => Promise<unknown>
  placeholder?: string
  label: string
}

/** Textarea with Save / Discard for a free-text notes field. The save button shows a spinner while it
 * saves, then a check for a moment. Keeps its own draft, so it can
 * stay mounted (hidden) while another editor is shown without losing unsaved text. */
export default function NotesEditor({ value, onSave, placeholder, label }: Props) {
  const [draft, setDraft] = useState(value)
  const [base, setBase] = useState(value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { state, track } = useSaveState()

  // The saved value changed (saved here or elsewhere): start from the new value.
  if (value !== base) {
    setBase(value)
    setDraft(value)
  }

  const dirty = draft !== value
  // Typing on after a save brings the button back at once.
  const shown = state === 'saved' && dirty ? null : state

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await track(onSave(draft))
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="notes-editor"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        rows={3}
        // The stored text replaces the draft: nothing may be typed meanwhile.
        readOnly={busy}
      />
      <div className="notes-buttons">
        {error && (
          <p className="error" role="alert">
            Not saved: {error}
          </p>
        )}
        {dirty && (
          <button type="button" className="secondary" onClick={() => setDraft(value)} disabled={busy}>
            Discard
          </button>
        )}
        <button type="submit" className="notes-save" data-save={shown ?? 'idle'} disabled={!dirty || busy || shown !== null}>
          <span className="notes-save-idle">Save notes</span>
          <span className="notes-save-saving">
            <span className="spinner" aria-hidden="true" /> Saving…
          </span>
          <span className="notes-save-saved">
            <Check size={16} strokeWidth={3} aria-hidden="true" /> Saved
          </span>
        </button>
        <SaveAnnouncement state={state} />
      </div>
    </form>
  )
}
