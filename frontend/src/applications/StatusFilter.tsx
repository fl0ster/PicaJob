import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, ListFilter } from 'lucide-react'
import { PickerPanel } from '../shell/Picker.tsx'
import type { ApplicationStatus } from './api.ts'

type Props = {
  statuses: ApplicationStatus[]
  /** Applications per status key, shown while no filter is set. */
  counts: Map<string, number>
  /** The status key filtered by; empty for all. */
  value: string
  onChange: (key: string) => void
}

/** A chip naming the status the list is filtered by, which opens a list in the pickers' panel:
 * a click (or Enter) on a status applies it and closes the list. */
export default function StatusFilter({ statuses, counts, value, onChange }: Props) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  // Where the arrow keys are, before Enter applies it.
  const [active, setActive] = useState(value)

  const options = [
    { key: '', label: 'All statuses', count: undefined },
    ...statuses.map((s) => ({ key: s.key, label: s.label, count: value ? undefined : counts.get(s.key) })),
  ]
  const at = options.findIndex((o) => o.key === active)
  const optionId = (index: number) => `${id}-${index}`
  const text = statuses.find((s) => s.key === value)?.label ?? 'All statuses'

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [at])

  const close = () => panel.current?.hidePopover()
  const pick = (key: string) => {
    close()
    if (key !== value) onChange(key)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      // Closing moves the focus to the chip, which this key would otherwise press.
      e.preventDefault()
      pick(active)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const to = e.key === 'ArrowDown' ? at + 1 : at - 1
      if (to >= 0 && to < options.length) setActive(options[to].key)
    }
  }

  return (
    <span className="app-status-filter">
      <button
        ref={trigger}
        type="button"
        className={value ? 'app-filter-chip active' : 'app-filter-chip'}
        popoverTarget={id}
        aria-haspopup="listbox"
        aria-label={`Filter by status: ${text}`}
      >
        <ListFilter size={16} aria-hidden="true" />
        <span>{text}</span>
        <ChevronDown size={16} aria-hidden="true" className="app-filter-chip-chevron" />
      </button>
      <PickerPanel
        panel={panel}
        anchor={trigger}
        id={id}
        label="Filter by status"
        panelClass="app-status-filter-panel"
        alignEnd
        bare
        onToggle={(open) => {
          if (open) setActive(value)
        }}
        onCancel={close}
        onDone={close}
      >
        <ul
          ref={list}
          className="picker-options"
          role="listbox"
          aria-label="Statuses"
          aria-activedescendant={at >= 0 ? optionId(at) : undefined}
          tabIndex={0}
          autoFocus
          onKeyDown={onKeyDown}
        >
          {options.map((o, i) => (
            <li
              key={o.key}
              id={optionId(i)}
              role="option"
              aria-selected={i === at}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o.key)}
            >
              <span className="picker-option-name">{o.label}</span>
              {o.count !== undefined && <span className="app-status-filter-count">{o.count}</span>}
            </li>
          ))}
        </ul>
      </PickerPanel>
    </span>
  )
}
