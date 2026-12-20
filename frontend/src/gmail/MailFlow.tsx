import type { ReactNode } from 'react'
import { ArrowRight, Mail, MailOpen, Pencil, Tag } from 'lucide-react'
import { LABEL_PATTERN, type MonitorSettings, type SaveSettings } from './api.ts'
import EditableText from '../shell/EditableText.tsx'
import SaveSlide, { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'

/** The Gmail label a handled mail gets, renamed where it stands. */
function LabelTag({ value, name, onSave }: { value: string; name: string; onSave: (label: string) => Promise<void> }) {
  const { state, track } = useSaveState()
  return (
    <span className="gm-label" title="Gmail label. Click to rename.">
      <Tag size={13} aria-hidden="true" />
      <SaveSlide state={state}>
        <EditableText
          value={value}
          fallback={value}
          label={name}
          placeholder="Label"
          singleLine
          onSave={(text) => {
            const label = text || value
            return track(
              LABEL_PATTERN.test(label)
                ? onSave(label)
                : Promise.reject(new Error('use letters, digits, spaces and _ . / - only')),
            )
          }}
        >
          {(text) => text}
        </EditableText>
      </SaveSlide>
      <Pencil className="gm-label-edit" size={12} aria-hidden="true" />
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
