import { Check, Pencil } from 'lucide-react'
import './editToggle.css'
import { leaveText } from './leaveText.ts'
import type { SaveState } from './useSaveState.ts'

/** Turns the edit mode of a card on (a pencil) and off again (Done). Its icon gives way to a spinner
 * while a text of the card is saved, then to a green check. */
export default function EditToggle({
  editing,
  state,
  label,
  onEdit,
  onDone,
}: {
  editing: boolean
  state: SaveState
  /** What the pencil edits. */
  label: string
  onEdit: () => void
  onDone: () => void
}) {
  const done = () => {
    // Pressed with the keyboard, the button itself has the focus, and keeps it as it turns back into
    // the pencil.
    leaveText()
    onDone()
  }
  // One button for both, so that a save started by Done is still shown on the pencil.
  return (
    <button
      type="button"
      className={editing ? 'small edit-done' : 'icon-button edit-pen'}
      // Pressing Done does not take the focus: the save that follows could move it from under the pointer.
      onMouseDown={editing ? (e) => e.preventDefault() : undefined}
      onClick={editing ? done : onEdit}
      title={editing ? undefined : 'Edit'}
      aria-label={editing ? undefined : label}
    >
      <span className="edit-mark" data-save={state ?? undefined} aria-hidden="true">
        {editing ? <Check className="edit-mark-idle" size={15} /> : <Pencil className="edit-mark-idle" size={16} />}
        <span className="spinner" />
        <Check className="edit-mark-saved" size={17} strokeWidth={3} />
      </span>
      {editing && 'Done'}
    </button>
  )
}
