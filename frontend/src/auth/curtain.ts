/**
 * After signing in, or finishing setup, on a desktop, the screen parts like a curtain: a copy
 * of it is laid over the page, then its brand panel slides off to the left and its form off to
 * the right, revealing the portal that renders underneath. Phones (the panels are stacked there) and
 * reduced motion skip it.
 */

/** The two columns of the sign-in screen start here (onboarding.css). */
const DESKTOP = '(min-width: 860px)'
const DURATION = 900

/** Whether the curtain would play on this screen. */
export function canPart(): boolean {
  return window.matchMedia(DESKTOP).matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Lays a copy of `screen` (the sign-in or setup screen's `main`) over the page, parts it, removes it. */
export function partCurtain(screen: HTMLElement) {
  const curtain = screen.cloneNode(true) as HTMLElement
  curtain.classList.add('auth-curtain')
  curtain.setAttribute('aria-hidden', 'true')
  curtain.inert = true
  // A copied password field paints as a grey block in Chrome: show its dots as plain text.
  for (const input of curtain.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
    input.type = 'text'
    input.value = '•'.repeat(input.value.length)
    input.removeAttribute('autocomplete')
  }
  // Canvases (the magpie) copy blank: paint each with what the original shows.
  const sources = screen.querySelectorAll('canvas')
  curtain.querySelectorAll('canvas').forEach((copy, i) => {
    const source = sources[i]
    copy.width = source.width
    copy.height = source.height
    copy.getContext('2d')?.drawImage(source, 0, 0)
  })
  document.body.append(curtain)

  const brand = curtain.querySelector<HTMLElement>('.auth-brand')
  const panel = curtain.querySelector<HTMLElement>('.auth-panel')
  const timing: KeyframeAnimationOptions = {
    duration: DURATION,
    // A beat for the portal to paint underneath before the halves move
    delay: 120,
    easing: 'cubic-bezier(0.65, 0, 0.25, 1)',
    fill: 'forwards',
  }
  const moves = [
    brand?.animate([{ translate: '0 0' }, { translate: '-100% 0' }], timing),
    panel?.animate([{ translate: '0 0' }, { translate: '100% 0' }], timing),
  ].filter((a) => a !== undefined)
  if (moves.length === 0) {
    curtain.remove()
    return
  }
  Promise.all(moves.map((a) => a.finished)).finally(() => curtain.remove())
}
