import type { ReactNode } from 'react'
import './checkbox.css'

/**
 * The app's checkbox: a native one, hidden under a drawn box, with its label and an optional hint below it.
 * Placement (`className`) is up to the host.
 */
export default function Checkbox({
  checked,
  onChange,
  disabled,
  hint,
  className = '',
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  hint?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <label className={`checkbox ${className}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="checkbox-box" aria-hidden="true">
        <svg viewBox="0 0 20 20">
          <path d="M5 10.4l3.4 3.4L15 6.8" pathLength={1} />
        </svg>
      </span>
      <span>
        {children}
        {hint && <span className="checkbox-hint">{hint}</span>}
      </span>
    </label>
  )
}
