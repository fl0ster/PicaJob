import { MODE_ICONS } from '../jobs/workModeIcons.ts'
import { type WorkMode, WORK_MODES } from './api.ts'

/** Remote / Hybrid / Office as icons, each named in its tooltip. */
export default function WorkModeSwitch({
  value,
  original = null,
  onPick,
  titleOf = (_key, label) => label,
  disabled,
  labelledBy,
  className = '',
}: {
  value: WorkMode | null
  /** The mode it was before it was changed, marked with a dot. */
  original?: WorkMode | null
  onPick: (mode: WorkMode) => void
  /** The tooltip of a mode. */
  titleOf?: (key: WorkMode, label: string) => string
  disabled?: boolean
  /** Id of its heading; without one it is named "Work mode". */
  labelledBy?: string
  className?: string
}) {
  return (
    <div
      className={`segmented app-work-mode ${className}`}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : 'Work mode'}
    >
      {WORK_MODES.map((m) => {
        const Icon = MODE_ICONS[m.key]
        return (
          <button
            key={m.key}
            type="button"
            role="radio"
            className={value === m.key ? 'tab active' : 'tab'}
            aria-checked={value === m.key}
            aria-label={original === m.key ? `${m.label} (original)` : m.label}
            onClick={() => onPick(m.key)}
            disabled={disabled}
            title={titleOf(m.key, m.label)}
          >
            <Icon size={16} aria-hidden="true" />
            {original === m.key && <span className="app-work-mode-original" aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )
}
