import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import type { SaveState } from './useSaveState.ts'
import './editToggle.css'

/** The icon of a button that turns an edit mode on or off (`EditToggle`, or an `icon-button edit-pen`): it
 * gives way to a spinner while what was edited is saved, then to a green check. */
export default function SaveMark({ state, children }: { state: SaveState; children: ReactNode }) {
  return (
    <span className="edit-mark" data-save={state ?? undefined} aria-hidden="true">
      <span className="edit-mark-idle">{children}</span>
      <span className="spinner" />
      <Check className="edit-mark-saved" size={17} strokeWidth={3} />
    </span>
  )
}
