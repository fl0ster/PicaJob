import type { ReactNode } from 'react'
import Magpie from './Magpie.tsx'
import MagpieTip from './MagpieTip.tsx'
import './mascot.css'

type Props = {
  /** What the bird says. */
  children: ReactNode
  /** A smaller bird and bubble, for a one-line remark. */
  compact?: boolean
  /** The tip mark, its bulb lit over the head, in place of the bust: for a heads-up. Goes with `compact`. */
  tip?: boolean
  className?: string
}

/**
 * Pica speaks: advice and remarks written by the AI, said by the magpie. A still bust, cropped by its
 * disc, that faces right, toward its words; everywhere else the bird faces left. Only for text addressed to the user, never for
 * copy in the user's own voice (a CV text) or for errors. Rules: design/mascot-brand-guide.md.
 */
export default function MagpieSays({ children, compact = false, tip = false, className = '' }: Props) {
  return (
    <div className={`magpie-says${compact ? ' compact' : ''}${tip ? ' tip' : ''} ${className}`}>
      <span className="magpie-says-stage" aria-hidden="true">
        {tip ? <MagpieTip /> : <Magpie mood="idle" still size={compact ? 45 : 64} />}
      </span>
      <div className="magpie-says-bubble">
        {children}
      </div>
    </div>
  )
}
