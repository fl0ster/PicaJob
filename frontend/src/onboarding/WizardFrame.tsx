import { type ReactNode, useEffect, useState } from 'react'
import '../auth/auth.css'
import './onboarding.css'
import logo from '../assets/brand/logo.png'
import ParallaxScene from './ParallaxScene.tsx'
import type { Scene } from './scenes.ts'
import ThemeSwitch from '../shell/ThemeSwitch.tsx'
import { PathLink } from '../auth/PathLink.tsx'
import { usePrefersDark, useTheme } from '../shell/useTheme.ts'

/**
 * The setup wizard's two columns, also the sign-in screen's: the step's parallax scene on the
 * brand panel (painted for the theme showing), the progress and the step's card beside it, the
 * theme switch in its bottom left.
 * Signing in has no progress (and its card sits in the middle). With `brandHref`, the mark links
 * there; with `onBrand` too, clicking it calls that in place of opening the link.
 */
export default function WizardFrame({
  scene,
  progress,
  brandHref,
  onBrand,
  children,
}: {
  /** The magpie scene on the brand panel (SCENES, or a wrapping build's own). */
  scene: Scene
  /** How far through setup, in percent (see setupProgress); none on the sign-in screen. */
  progress?: number
  /** Where the mark top left leads, if anywhere (a top-level path). */
  brandHref?: string
  /** Called on a plain click of the mark (with `brandHref`), which then does not navigate. */
  onBrand?: () => void
  children: ReactNode
}) {
  const [theme, setTheme] = useTheme()
  const prefersDark = usePrefersDark()
  const mode = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme
  const brand = (
    <>
      <img src={logo} alt="" />
      Pica
    </>
  )
  return (
    <main className={progress === undefined ? 'auth wizard wizard-sign-in' : 'auth wizard'}>
      <aside className="auth-brand">
        <ParallaxScene scene={scene} mode={mode} />
        {brandHref ? (
          <PathLink
            to={brandHref}
            className="wizard-brand"
            aria-label="Pica, home"
            onClick={(e) => {
              if (!onBrand || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              onBrand()
            }}
          >
            {brand}
          </PathLink>
        ) : (
          <p className="wizard-brand">{brand}</p>
        )}
      </aside>

      <section className="auth-panel">
        <div className="wizard-column">
          {progress !== undefined && <WizardProgress target={progress} />}
          {children}
        </div>
        {/* Bottom left of the form side, clear of the art */}
        <div className="wizard-theme">
          <ThemeSwitch theme={theme} onChange={setTheme} />
        </div>
      </section>
    </main>
  )
}

/** Shown last: a new frame (creating the account swaps it) fills on from here, not from 0. */
let shownPercent = 0

/** How far through setup, as one sun bar and a percentage (100% on the finish screen). */
function WizardProgress({ target }: { target: number }) {
  const [percent, setPercent] = useState(shownPercent)

  useEffect(() => {
    shownPercent = target
    // Two frames: the starting width has to be drawn once for the fill to animate from it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setPercent(target))
    })
    return () => cancelAnimationFrame(frame)
  }, [target])

  return (
    <div className="wizard-progress">
      <p className="wizard-progress-count">
        <strong>{target}%</strong> complete
      </p>
      <div
        className="wizard-progress-bar"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={target}
      >
        <span style={{ scale: `${percent / 100} 1` }} />
      </div>
    </div>
  )
}
