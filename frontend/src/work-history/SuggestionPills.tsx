import { Check, Plus } from 'lucide-react'
import './journal.css'

/** The LLM's quick-log phrases, drafted from the latest notes: each toggles into the note. */
export default function SuggestionPills({
  suggestions,
  picked,
  onToggle,
}: {
  suggestions: string[]
  picked: string[]
  onToggle: (suggestion: string) => void
}) {
  return (
    <div className="quick-log-pills" role="group" aria-label="Suggestions from your recent logs">
      {suggestions.map((s) => {
        const on = picked.includes(s)
        return (
          <button key={s} type="button" className="quick-log-pill" aria-pressed={on} onClick={() => onToggle(s)}>
            {on ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            {s}
          </button>
        )
      })}
    </div>
  )
}
