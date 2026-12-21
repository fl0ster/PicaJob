/**
 * On a desktop the sign-in screen is a curtain over the portal. Signing in (or finishing setup)
 * parts it: a copy of the screen is laid over the page, its brand panel slides off to the left
 * and its form off to the right, while the portal underneath zooms and fades in. Signing out
 * plays it backwards: the portal zooms out and fades while the panels close in over it.
 * Phones (the panels are stacked there) and reduced motion skip it.
 */

/** The two columns of the sign-in screen start here (onboarding.css). */
const DESKTOP = '(min-width: 860px)'
const DURATION = 900
const EASING = 'cubic-bezier(0.65, 0, 0.25, 1)'
/** How far the portal sits back while the curtain covers it. */
const AWAY = { opacity: 0, scale: '0.94' }
const HERE = { opacity: 1, scale: '1' }
/** How long signing out waits for the sign-in scene to decode before closing without it. */
const SCENE_WAIT = 1500

/** Whether the curtain would play on this screen. */
export function canPart(): boolean {
  return window.matchMedia(DESKTOP).matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Lays a copy of `screen` (the sign-in or setup screen's `main`) over the page, parts it, removes it. */
export function partCurtain(screen: HTMLElement) {
  const curtain = still(screen)
  curtain.classList.add('auth-curtain')
  document.body.append(curtain)

  const timing: KeyframeAnimationOptions = {
    duration: DURATION,
    // A beat for the portal to paint underneath before the halves move
    delay: 120,
    easing: EASING,
    fill: 'both',
  }
  const root = document.getElementById('root')
  // The middle of what shows: the portal opens on the top of its page.
  root?.style.setProperty('transform-origin', `50% ${window.innerHeight / 2}px`)
  const moves = [
    ...slide(curtain, 'open', timing),
    root?.animate([AWAY, HERE], { ...timing, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' }),
  ]
  settle(moves, () => {
    curtain.remove()
    root?.style.removeProperty('transform-origin')
  })
}

/**
 * Signing out: a copy of the portal stays on screen while `leave` swaps in the sign-in screen,
 * then the sign-in panels close in over the copy as it zooms out and fades.
 */
export async function closeCurtain(leave: () => void): Promise<void> {
  const root = document.getElementById('root')
  if (!root) return leave()

  // Scrolled as the page was, so the portal holds still where it was left.
  const stage = document.createElement('div')
  stage.className = 'auth-curtain-stage'
  stage.setAttribute('aria-hidden', 'true')
  stage.inert = true
  const portal = still(root)
  portal.removeAttribute('id')
  portal.style.transformOrigin = `50% ${window.scrollY + window.innerHeight / 2}px`
  stage.append(portal)
  document.body.append(stage)
  stage.scrollTop = window.scrollY

  leave()
  window.scrollTo(0, 0)
  const screen = await signInScreen()
  if (!screen) {
    stage.remove()
    return
  }
  const curtain = still(screen)
  curtain.classList.add('auth-curtain')
  stage.append(curtain)

  const timing: KeyframeAnimationOptions = { duration: DURATION, easing: EASING, fill: 'both' }
  const moves = [
    ...slide(curtain, 'close', timing),
    portal.animate([HERE, AWAY], { ...timing, easing: 'cubic-bezier(0.4, 0, 1, 1)' }),
  ]
  await new Promise<void>((done) => settle(moves, () => (stage.remove(), done())))
}

/** The panels' moves: parting off the sides, or closing in from them. */
function slide(curtain: HTMLElement, way: 'open' | 'close', timing: KeyframeAnimationOptions) {
  const panes: [string, string][] = [
    ['.auth-brand', '-100% 0'],
    ['.auth-panel', '100% 0'],
  ]
  return panes.map(([selector, off]) => {
    const frames = [{ translate: '0 0' }, { translate: off }]
    return curtain.querySelector<HTMLElement>(selector)?.animate(way === 'open' ? frames : frames.reverse(), timing)
  })
}

function settle(moves: (Animation | undefined)[], then: () => void) {
  Promise.all(moves.map((a) => a?.finished)).finally(then)
}

/** The sign-in screen once its scene has decoded (its copy would show the panel blank before). */
function signInScreen(): Promise<HTMLElement | null> {
  const started = performance.now()
  return new Promise((resolve) => {
    const look = () => {
      const screen = document.querySelector<HTMLElement>('main.wizard-sign-in')
      if (screen?.querySelector('.parallax.ready')) return resolve(screen)
      if (performance.now() - started > SCENE_WAIT) return resolve(screen)
      requestAnimationFrame(look)
    }
    look()
  })
}

/** A copy of `source` that looks like it and does nothing: no focus, no reader, no input. */
function still(source: HTMLElement): HTMLElement {
  const copy = source.cloneNode(true) as HTMLElement
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  // A copied password field paints as a grey block in Chrome: show its dots as plain text.
  for (const input of copy.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
    input.type = 'text'
    input.value = '•'.repeat(input.value.length)
    input.removeAttribute('autocomplete')
  }
  // Canvases (the magpie) copy blank: paint each with what the original shows.
  const sources = source.querySelectorAll('canvas')
  copy.querySelectorAll('canvas').forEach((canvas, i) => {
    const from = sources[i]
    canvas.width = from.width
    canvas.height = from.height
    canvas.getContext('2d')?.drawImage(from, 0, 0)
  })
  return copy
}
