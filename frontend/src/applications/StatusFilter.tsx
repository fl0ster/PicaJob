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

/** A chip naming the status the list is filtered by, which opens a panel to pick another, like
 * the date pickers: Done or a click outside applies it, Cancel and Escape don't. */
export default function StatusFilter({ statuses, counts, value, onChange }: Props) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const cancelled = useRef(false)
  const [picked, setPicked] = useState(value)

  const options = [
    { key: '', label: 'All statuses', count: undefined },
    ...statuses.map((s) => ({ key: s.key, label: s.label, count: value ? undefined : counts.get(s.key) })),
  ]
  const at = options.findIndex((o) => o.key === picked)
  const optionId = (index: number) => `${id}-${index}`
  const text = statuses.find((s) => s.key === value)?.label ?? 'All statuses'

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [at])

  const close = () => panel.current?.hidePopover()
  const cancel = () => {
    cancelled.current = true
    close()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      close()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const to = e.key === 'ArrowDown' ? at + 1 : at - 1
      if (to >= 0 && to < options.length) setPicked(options[to].key)
    }
  }

  return (
    <span
      className="app-status-filter"
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancelled.current = true
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={value ? 'app-filter-chip active' : 'app-filter-chip'}
        popoverTarget={id}
        aria-haspopup="dialog"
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
        title="Filter by status"
        panelClass="app-status-filter-panel"
        onToggle={(open) => {
          if (open) {
            cancelled.current = false
            setPicked(value)
          } else if (!cancelled.current && picked !== value) {
            onChange(picked)
          }
        }}
        onCancel={cancel}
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
              // The list keeps the focus, for the arrows and Enter.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setPicked(o.key)}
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
