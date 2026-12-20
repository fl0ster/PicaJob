import { useState } from 'react'
import { describeError } from '../cv/api.ts'
import './notes.css'

type Props = {
  value: string
  onSave: (notes: string) => Promise<unknown>
  placeholder?: string
  label: string
}

/** Textarea with Save / Discard for a free-text notes field. Keeps its own draft, so it can
 * stay mounted (hidden) while another editor is shown without losing unsaved text. */
export default function NotesEditor({ value, onSave, placeholder, label }: Props) {
  const [draft, setDraft] = useState(value)
  const [base, setBase] = useState(value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The saved value changed (saved here or elsewhere): start from the new value.
  if (value !== base) {
    setBase(value)
    setDraft(value)
  }

  const dirty = draft !== value

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await onSave(draft)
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
        <button type="submit" disabled={!dirty || busy}>
          {busy ? 'Saving…' : 'Save notes'}
        </button>
      </div>
    </form>
  )
}
