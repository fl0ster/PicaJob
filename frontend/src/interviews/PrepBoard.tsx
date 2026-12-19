import { type ReactNode, type ToggleEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Check, ChevronDown, Pencil, Plus } from 'lucide-react'
import type { OwnQuestion, PrepSheet } from '../applications/api.ts'
import MagpieSays from '../mascot/MagpieSays.tsx'
import EditableText from '../shell/EditableText.tsx'
import { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import '../shell/sheet.css'
import { type SaveState, useSaveState } from '../shell/useSaveState.ts'
import InterviewerAvatar from './InterviewerAvatar.tsx'
import PrepMarkdown, { PrepAnswer } from './PrepMarkdown.tsx'
import type { Evidence, PrepBoardModel } from './prepSheetModel.ts'
import { useOwnQuestions } from './useOwnQuestions.ts'

type Props = {
  sheet: PrepSheet
  model: PrepBoardModel
  /** Nothing can be edited. */
  locked: boolean
  /** Stores the user's own answer to a question of the sheet; an empty one goes back to the sheet's. */
  onSaveAnswer: (question: string, answer: string) => Promise<unknown>
  /** Stores the user's wording of a question of the sheet; an empty one removes it. */
  onSaveQuestion: (question: string, wording: string) => Promise<unknown>
  /** Adds or changes a question of the user's own; one without a question is removed. */
  onSaveOwn: (question: OwnQuestion) => Promise<unknown>
}

/** A prep sheet as a board to take in at a glance: what the round is about over the
 * questions to expect, and beside them what to watch out for and what to ask. */
export default function PrepBoard(props: Props) {
  const { sheet, model } = props
  return (
    <div className="prep-board">
      <div className="prep-cols">
        <div className="prep-main">
          {model.brief && <MagpieSays>{model.brief}</MagpieSays>}
          <Questions {...props} />
        </div>
        <div className="prep-side">
          {/* Without a description there was nothing to compare the record with. */}
          {(model.watchOut || model.gaps.length > 0 || (model.noGaps && sheet.sources?.posting !== false)) && (
            <WatchOut model={model} making={sheet.status === 'queued'} />
          )}
          <AskThem {...props} />
        </div>
      </div>

      {model.rest && (
        <section className="prep-rest" aria-labelledby="prep-rest">
          <h3 id="prep-rest">Your notes</h3>
          <PrepMarkdown text={model.rest} />
        </section>
      )}
    </div>
  )
}

/** The questions the sheet came with that the user did not remove, in their wording. */
function remaining<Q extends { question: string }>(sheet: PrepSheet, questions: Q[], section: OwnQuestion['section']) {
  return questions
    .map((q, i) => ({ ...q, id: `${section}-${i}`, wording: sheet.questions[q.question] ?? q.question }))
    .filter((q) => q.wording)
}

/** What the interviewers will ask: the round's likely questions, and one per line of the CV, each
 * followed by those the user added. All are open, until the interviewer is pressed: in quiz mode they
 * are closed, and opening one closes the rest. */
function Questions({ sheet, model, locked, onSaveAnswer, onSaveQuestion, onSaveOwn }: Props) {
  const { own, add, save } = useOwnQuestions(sheet, onSaveOwn)
  const likely = remaining(sheet, model.likely, 'likely')
  const probes = remaining(sheet, model.probes, 'probes')
  const tabs = ([
    { key: 'likely', label: 'Most likely', questions: likely, own: own.filter((q) => q.section === 'likely') },
    { key: 'probes', label: 'About your CV', questions: probes, own: own.filter((q) => q.section === 'probes') },
  ] as const).filter((t) => t.key === 'likely' || t.questions.length + t.own.length > 0)
  const [tab, setTab] = useState<OwnQuestion['section']>(likely.length > 0 ? 'likely' : 'probes')
  const shown = tabs.find((t) => t.key === tab) ?? tabs[0]
  const [quiz, setQuiz] = useState(false)
  // The cards the user opened or closed themselves; the others are as the mode has them.
  const [toggled, setToggled] = useState<Record<string, boolean>>({})

  const toggleQuiz = () => {
    setQuiz(!quiz)
    setToggled({})
  }
  const card = (id: string) => {
    const open = toggled[id] ?? !quiz
    return {
      open,
      onToggle: (e: ToggleEvent<HTMLDetailsElement>) => {
        const el = e.currentTarget
        // Also fires for cards that were opened or closed from here.
        if (el.open === open) return
        if (!quiz) return setToggled((all) => ({ ...all, [id]: el.open }))
        flushSync(() => setToggled({ [id]: el.open }))
        // A long answer closing above can take the question off the screen.
        if (el.open) el.querySelector('summary')?.scrollIntoView({ block: 'nearest' })
      },
    }
  }
  const addOwn = () => {
    const id = add(shown.key)
    if (quiz) setToggled({ [id]: true })
  }

  return (
    <section className="sheet prep-questions" aria-labelledby="prep-questions">
      <header className="sheet-head">
        <InterviewerAvatar quiz={quiz} onToggle={toggleQuiz} />
        <h3 id="prep-questions">What they’ll ask you</h3>
        {tabs.length > 1 && (
          <div className="sheet-tabs">
            <div className="segmented" role="group" aria-label="Show questions">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={t === shown ? 'tab active' : 'tab'}
                  aria-pressed={t === shown}
                  onClick={() => setTab(t.key)}
                >
                  {t.label} <span className="prep-count">{t.questions.length + t.own.length}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </header>
      <ul key={shown.key} className="prep-list">
        {shown.questions.map((q) => {
          const suggested = [q.key, q.answer].filter(Boolean).join('\n')
          return (
            <li key={q.id}>
              <QuestionCard
                {...card(q.id)}
                question={q.wording}
                answer={sheet.answers[q.question] ?? suggested}
                suggested={suggested}
                locked={locked}
                onSaveQuestion={(wording) => onSaveQuestion(q.question, wording)}
                onSaveAnswer={(answer) => onSaveAnswer(q.question, answer === suggested ? '' : answer)}
              >
                <Tags evidence={q} checked={sheet.sources != null && !sheet.edited} />
              </QuestionCard>
            </li>
          )
        })}
        {shown.own.map((q) => (
          <li key={q.id}>
            <QuestionCard
              {...card(q.id)}
              question={q.question}
              answer={q.answer}
              locked={locked}
              onSaveQuestion={(question) => save({ ...q, question })}
              onSaveAnswer={(answer) => save({ ...q, answer })}
            />
          </li>
        ))}
      </ul>
      {!locked && <AddQuestion onAdd={addOwn} />}
    </section>
  )
}

function AddQuestion({ onAdd }: { onAdd: () => void }) {
  return (
    // Pressing it does not take the focus, which could move it from under the pointer.
    <button type="button" className="prep-add" onMouseDown={(e) => e.preventDefault()} onClick={onAdd}>
      <Plus size={16} aria-hidden="true" /> Add your own question
    </button>
  )
}

/** Turns the edit mode of a card on (a pencil) and off again (Done). Its icon gives way to a spinner
 * while a text of the card is saved, then to a green check. */
function EditToggle({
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
    // Leaving the text being edited saves it. Pressed with the keyboard, the button itself has the
    // focus, and keeps it as it turns back into the pencil.
    const active = document.activeElement
    if (active instanceof HTMLElement && active.isContentEditable) active.blur()
    onDone()
  }
  // One button for both, so that a save started by Done is still shown on the pencil.
  return (
    <button
      type="button"
      className={editing ? 'small prep-done' : 'icon-button prep-edit'}
      // Pressing Done does not take the focus: the save that follows could move it from under the pointer.
      onMouseDown={editing ? (e) => e.preventDefault() : undefined}
      onClick={editing ? done : onEdit}
      title={editing ? undefined : 'Edit'}
      aria-label={editing ? undefined : label}
    >
      <span className="prep-mark" data-save={state ?? undefined} aria-hidden="true">
        {editing ? <Check className="prep-mark-idle" size={15} /> : <Pencil className="prep-mark-idle" size={16} />}
        <span className="spinner" />
        <Check className="prep-mark-saved" size={17} strokeWidth={3} />
      </span>
      {editing && 'Done'}
    </button>
  )
}

/** What to ask the interviewers: the sheet's questions, then the user's. They are edited together, as
 * one card is. */
function AskThem({ sheet, model, locked, onSaveQuestion, onSaveOwn }: Props) {
  const { own, add, save } = useOwnQuestions(sheet, onSaveOwn)
  const [editing, setEditing] = useState(false)
  const { state, track } = useSaveState()
  const list = useRef<HTMLOListElement>(null)
  const suggested = remaining(sheet, model.askThem.map((question) => ({ question })), 'ask')
  const ownAsk = own.filter((q) => q.section === 'ask')
  const edit = () => {
    flushSync(() => setEditing(true))
    list.current?.querySelector<HTMLElement>('.prep-q')?.focus()
  }
  const addOwn = () => {
    add('ask')
    setEditing(true)
  }
  return (
    <section aria-labelledby="prep-ask-them">
      <div className="prep-ask-head">
        <h3 id="prep-ask-them">Ask them</h3>
        {!locked && suggested.length + ownAsk.length > 0 && (
          <EditToggle
            editing={editing}
            state={state}
            label="Edit the questions to ask them"
            onEdit={edit}
            onDone={() => setEditing(false)}
          />
        )}
        <SaveAnnouncement state={state} />
      </div>
      <ol ref={list} className="prep-ask-them">
        {suggested.map((q) => (
          <AskItem
            key={q.id}
            // Earlier versions stored the user's wording as an answer.
            value={sheet.questions[q.question] ?? sheet.answers[q.question] ?? q.question}
            editing={editing && !locked}
            track={track}
            onSave={(wording) => onSaveQuestion(q.question, wording)}
          />
        ))}
        {ownAsk.map((q) => (
          <AskItem
            key={q.id}
            value={q.question}
            editing={editing && !locked}
            track={track}
            onSave={(question) => save({ ...q, question })}
          />
        ))}
      </ol>
      {!locked && <AddQuestion onAdd={addOwn} />}
    </section>
  )
}

const REMOVE_HINT = 'Leave it empty to remove the question'

function AskItem({
  value,
  editing,
  track,
  onSave,
}: {
  value: string
  editing: boolean
  /** Shows a save of the question. */
  track: <T>(save: Promise<T>) => Promise<T>
  /** Stores the question; an empty one is removed. */
  onSave: (question: string) => Promise<unknown>
}) {
  const [isNew] = useState(!value)
  return (
    <li>
      <EditableText
        className="prep-q boxed"
        value={value}
        label="Question to ask them"
        placeholder={isNew ? 'What do you want to ask?' : REMOVE_HINT}
        singleLine
        autoFocus={isNew && !value}
        disabled={!editing}
        onSave={(text) => track(onSave(text))}
        onEmpty={() => void onSave('')}
      >
        {(text) => text}
      </EditableText>
    </li>
  )
}

/** Works like a flash card: closed, only the question; open, also the answer (the point to land, then a
 * sample) and what it rests on (`children`). The title only opens and closes it: its pencil turns both
 * texts into fields, until Done is pressed or the card is closed. */
function QuestionCard({
  open,
  onToggle,
  question,
  answer,
  suggested = '',
  locked,
  onSaveQuestion,
  onSaveAnswer,
  children,
}: {
  open: boolean
  onToggle: (e: ToggleEvent<HTMLDetailsElement>) => void
  question: string
  answer: string
  /** The sheet's answer, which an emptied one goes back to; the user's own questions have none. */
  suggested?: string
  locked: boolean
  /** Stores the question; an empty one is removed. */
  onSaveQuestion: (question: string) => Promise<unknown>
  onSaveAnswer: (answer: string) => Promise<unknown>
  children?: ReactNode
}) {
  const [isNew] = useState(!question)
  const [editMode, setEditMode] = useState(isNew)
  const editing = editMode && open && !locked
  const card = useRef<HTMLDetailsElement>(null)
  const { state, track } = useSaveState()
  const focusAnswer = () => card.current?.querySelector<HTMLElement>('.prep-answer')?.focus()
  const edit = () => {
    flushSync(() => setEditMode(true))
    focusAnswer()
  }
  return (
    <details
      ref={card}
      className={`prep-card${editing ? ' editing' : ''}`}
      open={open}
      onToggle={(e) => {
        if (!e.currentTarget.open) setEditMode(false)
        onToggle(e)
      }}
    >
      <summary>
        <span
          className="prep-card-main prep-card-title"
          // Clicks and spaces are for the text being edited, not for closing the card.
          onClick={editing ? (e) => e.preventDefault() : undefined}
          onKeyUp={editing ? (e) => e.key === ' ' && e.preventDefault() : undefined}
        >
          <EditableText
            className="prep-q boxed"
            value={question}
            label="Question they might ask"
            placeholder={isNew ? 'What might they ask?' : REMOVE_HINT}
            singleLine
            autoFocus={isNew && !question}
            disabled={!editing}
            onSave={(text) => track(onSaveQuestion(text))}
            onEmpty={() => void onSaveQuestion('')}
            onEnter={focusAnswer}
          >
            {(text) => text}
          </EditableText>
        </span>
        <ChevronDown size={18} className="prep-chevron" aria-hidden="true" />
      </summary>
      <div className="prep-card-body">
        <SaveAnnouncement state={state} />
        <EditableText
          className="prep-answer boxed"
          value={answer}
          fallback={suggested}
          label={`Your answer to: ${question || 'your question'}`}
          placeholder={
            !editing
              ? 'No answer yet'
              : suggested
                ? 'Write your own answer, or leave it empty to get the suggested one back'
                : 'Write your answer'
          }
          disabled={!editing}
          onSave={(text) => track(onSaveAnswer(text))}
        >
          {(text) => <PrepAnswer text={text} own={!suggested || text !== suggested} />}
        </EditableText>
        <div className="prep-foot">
          {children}
          {!locked && (
            <EditToggle
              editing={editing}
              state={state}
              label={`Edit the question and answer: ${question}`}
              onEdit={edit}
              onDone={() => setEditMode(false)}
            />
          )}
        </div>
      </div>
    </details>
  )
}

/** Which of the user's records a question rests on. One that rests on nothing says so; one that
 * rests on the posting alone shows no tag, nor does one where that is not known (an edited sheet,
 * or one made before questions had to say it: `checked` is false). */
function Tags({ evidence, checked }: { evidence: Evidence; checked: boolean }) {
  const tags = [
    evidence.cv && 'Your CV',
    evidence.notes.length > 0 && 'Your journal',
  ].filter((t): t is string => !!t)
  if (tags.length === 0 && (evidence.posting || !checked)) return null
  return (
    <span className="prep-tags">
      {tags.length > 0 ? (
        tags.map((t) => (
          <span key={t} className="prep-tag">
            {t}
          </span>
        ))
      ) : (
        <span className="prep-tag typical">Typical for this kind of round</span>
      )}
    </span>
  )
}

/** The one thing most likely to cost the user this round, then what the posting asks for that the
 * record does not show, each with an honest answer. A sheet that names no such thing has no remark:
 * the gaps speak for themselves. */
function WatchOut({ model, making }: { model: PrepBoardModel; making: boolean }) {
  const remark =
    model.watchOut ??
    (making
      ? 'I’m working out what could cost you this round…'
      : model.gaps.length === 0
        ? 'Nothing important: your record covers what the posting asks for.'
        : null)
  return (
    <section aria-labelledby="prep-watch-out">
      <h3 id="prep-watch-out">Watch out for</h3>
      {remark && (
        <MagpieSays compact tip>
          {remark}
        </MagpieSays>
      )}
      {model.gaps.length > 0 && (
        <ul className="prep-list">
          {model.gaps.map((g, i) => (
            <li key={i}>
              <details className="prep-card gap">
                <summary>
                  <span className="prep-card-main">
                    <span className="prep-q">{g.requirement}</span>
                  </span>
                  <ChevronDown size={18} className="prep-chevron" aria-hidden="true" />
                </summary>
                <div className="prep-card-body">
                  <PrepMarkdown text={g.answer} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
