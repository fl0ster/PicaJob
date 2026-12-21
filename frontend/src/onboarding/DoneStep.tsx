import { type ReactNode, useEffect, useState } from 'react'
import Magpie from '../mascot/Magpie.tsx'
import { canPart, partCurtain } from '../auth/curtain.ts'

/** How long the progress bar takes to fill (onboarding.css): the party starts once it is full. */
const FILL_MS = 640

/**
 * Setup is saved: the bar fills to 100%, then the magpie celebrates (the brand guide's real
 * win, played once). The app opens when the user is ready, not straight after the last step.
 */
export default function DoneStep({
  onOpen,
  note = 'Your vault is ready. Everything you added is saved, and you can change it any time.',
}: {
  onOpen: () => void
  /** The line under the heading. */
  note?: ReactNode
}) {
  const [party, setParty] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setParty(true), FILL_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <section className="auth-card wizard-card wizard-done" aria-labelledby="wizard-done-title">
      <span className="wizard-done-stage" aria-hidden="true">
        <Magpie size={160} celebrate={party} />
      </span>
      <header>
        <h1 id="wizard-done-title">You’re all set.</h1>
        <p className="auth-note">{note}</p>
      </header>
      <button type="button" className="primary auth-submit" onClick={(e) => {
          // On to the portal: the wizard parts to reveal it, as signing in does.
          const screen = e.currentTarget.closest('main')
          if (screen && canPart()) partCurtain(screen)
          onOpen()
        }}
        autoFocus
      >
        Open Pica
      </button>
    </section>
  )
}
