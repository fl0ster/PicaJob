import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ArrowRight, Mail, MailOpen, Pencil, Tag } from 'lucide-react'
import { LABEL_PATTERN, type MonitorSettings, type SaveSettings } from './api.ts'
import EditableText from '../shell/EditableText.tsx'
import SaveMark from '../shell/SaveMark.tsx'
import { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'

/** The Gmail label a handled mail gets. The pencil makes it a field; Enter or leaving it saves, Escape cancels. */
function LabelTag({ value, name, onSave }: { value: string; name: string; onSave: (label: string) => Promise<void> }) {
  const { state, track } = useSaveState()
  const [editing, setEditing] = useState(false)
  const tag = useRef<HTMLSpanElement>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  const byKey = useRef(false)

  // The whole name is selected, to be typed over.
  useEffect(() => {
    const text = editing && tag.current?.querySelector('.editable-text')
    if (text) window.getSelection()?.selectAllChildren(text)
  }, [editing])

  const save = (text: string) => {
    const label = text || value
    return track(
      LABEL_PATTERN.test(label)
        ? onSave(label)
        : Promise.reject(new Error('use letters, digits, spaces and _ . / - only')),
    )
  }

  return (
    <span className="gm-label">
      <span
        ref={tag}
        className={`gm-tag${editing ? ' editing' : ''}`}
        // Seen before the text, which leaves itself on these keys.
        onKeyDownCapture={(e) => {
          byKey.current = e.key === 'Enter' || e.key === 'Escape'
        }}
        onBlur={() => {
          setEditing(false)
          // Finished with the keyboard: it goes on from the pencil.
          if (byKey.current) pencil.current?.focus()
        }}
      >
        <Tag size={13} aria-hidden="true" />
        <span>
          <EditableText
            value={value}
            fallback={value}
            label={name}
            placeholder="Label"
            singleLine
            disabled={!editing}
            autoFocus={editing}
            onSave={save}
          >
            {(text) => text}
          </EditableText>
        </span>
      </span>
      <button
        ref={pencil}
        type="button"
        className="icon-button edit-pen"
        title="Rename"
        aria-label={`Rename the ${name}`}
        // While editing, pressing it only finishes: the text must not be left before the click.
        onMouseDown={editing ? (e) => e.preventDefault() : undefined}
        onClick={() => {
          if (editing) return pencil.current?.focus()
          byKey.current = false
          setEditing(true)
        }}
      >
        <SaveMark state={state}>
          <Pencil size={16} />
        </SaveMark>
      </button>
      <SaveAnnouncement state={state} />
    </span>
  )
}

function Lane({ kind, name, result, children }: { kind: string; name: string; result: string; children: ReactNode }) {
  return (
    <li className="gm-lane">
      <span className={`badge gm-kind ${kind}`}>{name}</span>
      <ArrowRight className="gm-lane-arrow" size={16} aria-hidden="true" />
      <span className="gm-lane-result">{result}</span>
      <span className="gm-lane-mail">{children}</span>
    </li>
  )
}

const Unread = () => (
  <span className="gm-mail-state">
    <Mail size={14} aria-hidden="true" /> Stays unread
  </span>
)

/** The whole feature in one picture: a job mail goes one of three ways. The labels are edited right in it. */
export default function MailFlow({ settings, onSave }: { settings: MonitorSettings; onSave: SaveSettings }) {
  return (
    <section className="cs-card" aria-labelledby="gm-flow-title">
      <header className="cs-card-head">
        <h3 id="gm-flow-title">What happens to your mail</h3>
      </header>
      <div className="gm-flow">
        <div className="gm-source">
          <Mail size={22} aria-hidden="true" />
          <span>Unread job mail</span>
        </div>
        <ul className="gm-lanes">
          <Lane kind="rejection" name="Rejection" result="Application marked rejected">
            <span className="gm-mail-state">
              <MailOpen size={14} aria-hidden="true" /> Marked read
            </span>
            <LabelTag
              value={settings.label}
              name="Gmail label for rejections"
              onSave={(label) => onSave({ label })}
            />
          </Lane>
          <Lane kind="interview" name="Interview steps" result="Steps added to the application">
            <Unread />
            <LabelTag
              value={settings.interview_label}
              name="Gmail label for interview steps"
              onSave={(interview_label) => onSave({ interview_label })}
            />
          </Lane>
          <Lane kind="other" name="Anything else" result="Left alone">
            <Unread />
          </Lane>
        </ul>
      </div>
    </section>
  )
}
