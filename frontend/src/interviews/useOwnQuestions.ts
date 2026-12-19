import { useRef, useState } from 'react'
import type { OwnQuestion, PrepSheet } from '../applications/api.ts'

/** The questions the user added to a sheet, with those they are adding right now: such a one is
 * shown until the sheet has it, and only kept here for as long as it has no question. */
export function useOwnQuestions(sheet: PrepSheet, onSave: (question: OwnQuestion) => Promise<unknown>) {
  const [added, setAdded] = useState<OwnQuestion[]>([])
  // Those sent to be stored, also when the sheet does not have them yet.
  const sent = useRef(new Set<string>())
  const stored = (id: string) => sheet.own_questions.some((q) => q.id === id)

  /** Returns the id of the new question. */
  const add = (section: OwnQuestion['section']): string => {
    // Leaving the text being edited saves it.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    setAdded((qs) => [...qs, { id, section, question: '', answer: '' }])
    return id
  }
  const save = (q: OwnQuestion) => {
    setAdded((qs) => qs.map((a) => (a.id === q.id ? q : a)))
    if (!q.question) return Promise.resolve()
    sent.current.add(q.id)
    return onSave(q)
  }
  const remove = async (q: OwnQuestion) => {
    // One that was never stored needs no removing there.
    if (stored(q.id) || sent.current.has(q.id)) await onSave({ ...q, question: '' })
    setAdded((qs) => qs.filter((a) => a.id !== q.id))
  }
  return { own: [...sheet.own_questions, ...added.filter((a) => !stored(a.id))], add, save, remove }
}
