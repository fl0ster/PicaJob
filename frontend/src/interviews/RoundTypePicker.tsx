import { type KeyboardEvent, type RefObject, useEffect, useId, useRef, useState } from 'react'
import { Pencil, Search } from 'lucide-react'
import Picker from '../shell/Picker.tsx'
import { findRoundTypes, roundTypeOf } from './interviewRounds.ts'
import './roundTypePicker.css'

/** What is picked from the list, or else the text as it was typed. */
type Choice = { typed: string; picked: string | null }

const nameOf = ({ typed, picked }: Choice) => {
  const name = (picked ?? typed).trim()
  return roundTypeOf(name) ?? name
}

type Props = {
  /** The round's own name; blank while it goes by `defaultName`. */
  title: string
  /** "Round 2". */
  defaultName: string
  /** Called once, when the panel closes on a changed name; with a blank one for the default. */
  onChange: (title: string) => void
  /** The round's name as shown, which the panel opens under: it is what is being edited. */
  anchor: RefObject<HTMLElement | null>
}

/** A circled pencil which opens a field to name an interview round, over the usual types of rounds.
 * Done, Enter or a click outside applies it; Cancel and Escape don't. */
export default function RoundTypePicker({ title, defaultName, onChange, anchor }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const current: Choice = { typed: '', picked: title }
  const [choice, setChoice] = useState(current)
  return (
    <Picker
      panel={panel}
      anchor={anchor}
      icon={<Pencil size={16} aria-hidden="true" />}
      iconClass="app-icon-btn"
      text={title || defaultName}
      label={`Rename ${defaultName.toLowerCase()}`}
      panelClass="round-type-panel"
      onOpen={() => setChoice(current)}
      onApply={() => {
        const name = nameOf(choice)
        if (name !== nameOf(current)) onChange(name)
      }}
      clearLabel="Clear"
      onClear={title ? () => onChange('') : undefined}
    >
      <RoundTypes
        title={title}
        defaultName={defaultName}
        choice={choice}
        onChange={setChoice}
        onDone={() => panel.current?.hidePopover()}
      />
    </Picker>
  )
}

function RoundTypes({
  title,
  defaultName,
  choice,
  onChange,
  onDone,
}: Pick<Props, 'title' | 'defaultName'> & {
  choice: Choice
  onChange: (choice: Choice) => void
  /** Enter was pressed. */
  onDone: () => void
}) {
  const id = useId()
  const list = useRef<HTMLUListElement>(null)
  // A name that is none of the types comes first.
  const own = choice.typed.trim() || title
  const isOwn = own !== '' && !roundTypeOf(own)
  const options = [...(isOwn ? [own] : []), ...findRoundTypes(choice.typed)]
  const at = options.indexOf(nameOf(choice))
  const optionId = (index: number) => `${id}-${index}`

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [at])

  const pick = (name: string) => onChange({ ...choice, picked: name })

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      // Closing moves the focus to the pencil, which this key would otherwise press.
      e.preventDefault()
      onDone()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const to = e.key === 'ArrowDown' ? at + 1 : at - 1
      if (to >= 0 && to < options.length) pick(options[to])
    }
  }

  return (
    <>
      <label className="picker-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          aria-label={`${defaultName}: name`}
          aria-expanded={options.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={at >= 0 ? optionId(at) : undefined}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          maxLength={128}
          placeholder="Pick a type or name it yourself"
          value={choice.picked ?? choice.typed}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => onChange({ typed: e.target.value, picked: null })}
          onKeyDown={onKeyDown}
        />
      </label>
      <ul ref={list} id={id} className="picker-options" role="listbox" aria-label="Round types">
        {options.map((name, i) => (
          <li
            key={name}
            id={optionId(i)}
            role="option"
            aria-selected={i === at}
            // The field keeps the focus, for the arrows and Enter.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(name)}
          >
            <span className="picker-option-name">{name}</span>
            {isOwn && i === 0 && <span className="round-type-own">Your own</span>}
          </li>
        ))}
      </ul>
    </>
  )
}
