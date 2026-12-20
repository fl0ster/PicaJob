import type { ReactNode } from 'react'
import './eyeSwitch.css'

type Props = {
  /** On: what the label names is hidden. */
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  children: ReactNode
}

/** A switch that hides something from a part of the app. Its eye closes as it turns on. */
export default function EyeSwitch({ checked, onChange, disabled, children }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="eye-switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="eye-switch-track" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path className="lid-upper" d="M2 12q10-13 20 0" />
          <path className="lid-lower" d="M2 12q10 13 20 0" />
          <circle cx="12" cy="12" r="2.8" />
          <path className="lashes" d="M12 15.9v3.2M6.5 14.8l-1.7 2.6M17.5 14.8l1.7 2.6" />
        </svg>
      </span>
      {children}
    </button>
  )
}
