import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FRAME, MODES, type Mode, type Scene, addScenes, scenes } from './scenes.ts'

export type { Mode } from './scenes.ts'

/**
 * The first theme's layers, decoded once per page load. The scene only shows when all of them
 * are ready, so nothing pops in layer by layer and later steps crossfade without waiting on the
 * network. The other theme's layers are only put in after that, so they don't hold it up.
 */
let loaded = false
let loading: Promise<void> | null = null
function loadLayers(mode: Mode) {
  const { back, front } = FRAME[mode]
  loading ??= Promise.allSettled(
    [back, ...scenes.map((scene) => scene[mode]), front].map((src) => {
      const img = new Image()
      img.src = src
      return img.decode()
    }),
  ).then(() => {
    loaded = true
  })
  return loading
}

/**
 * Where the drift is and which scene shows, kept across mounts: creating the account swaps the
 * whole wizard frame, and the new one carries on from here instead of jumping back.
 */
const drift = { x: 0, y: 0 }
let lastScene: Scene | null = null

/** Degrees of device tilt that reach the edge of the movement. */
const TILT_RANGE = 20

/** A layer's share of the movement: the sky barely moves, the foliage most. */
const depth = (d: number) => ({ '--depth': d }) as CSSProperties

const clamp = (v: number) => Math.max(-1, Math.min(1, v))

/**
 * The setup wizard's art panel: a sky, the step's magpie scene and foreground foliage, each
 * drifting a little with the cursor (or the phone's tilt where that needs no permission prompt),
 * painted for the theme showing. A theme switch crossfades one set into the other.
 */
export default function ParallaxScene({ scene: step, mode }: { scene: Scene; mode: Mode }) {
  addScenes(step)
  const [ready, setReady] = useState(loaded)
  const [scene, setScene] = useState(lastScene ?? step)
  const firstMode = useRef(mode)
  const root = useRef<HTMLDivElement>(null)

  // A new step (or a new frame on a later step) crossfades from the scene that was showing.
  useEffect(() => {
    lastScene = step
    // Two frames: the previous scene has to be drawn once for the fade to run from it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setScene(step))
    })
    return () => cancelAnimationFrame(frame)
  }, [step])

  useLayoutEffect(() => {
    root.current?.style.setProperty('--px', drift.x.toFixed(4))
    root.current?.style.setProperty('--py', drift.y.toFixed(4))
  }, [])

  // Only the theme showing first is waited on: a later switch finds the other set already put in.
  useEffect(() => {
    if (loaded) return
    let live = true
    loadLayers(firstMode.current).then(() => live && setReady(true))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const now = drift
    const target = { ...drift }
    let frame = 0

    // Eases toward the target and stops once there, so an idle page draws nothing.
    const tick = () => {
      now.x += (target.x - now.x) * 0.08
      now.y += (target.y - now.y) * 0.08
      el.style.setProperty('--px', now.x.toFixed(4))
      el.style.setProperty('--py', now.y.toFixed(4))
      const settled = Math.abs(target.x - now.x) < 0.001 && Math.abs(target.y - now.y) < 0.001
      frame = settled ? 0 : requestAnimationFrame(tick)
    }
    const aim = (x: number, y: number) => {
      target.x = clamp(x)
      target.y = clamp(y)
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
    }

    // The first reading is how the phone is held: tilt is measured from there.
    let rest: { beta: number; gamma: number } | null = null
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return
      rest ??= { beta: e.beta, gamma: e.gamma }
      aim((e.gamma - rest.gamma) / TILT_RANGE, (e.beta - rest.beta) / TILT_RANGE)
    }
    // iOS only reports tilt after a permission prompt: skip it there rather than ask.
    const tilt =
      'DeviceOrientationEvent' in window &&
      typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission !==
        'function'

    window.addEventListener('pointermove', onPointer, { passive: true })
    if (tilt) window.addEventListener('deviceorientation', onTilt, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('deviceorientation', onTilt)
      cancelAnimationFrame(frame)
    }
  }, [])

  // Both themes' layers sit in each depth, the showing one's faded in.
  const themes = MODES.filter((m) => m === mode || ready)
  const layer = (m: Mode, src: string, on = true) => (
    <img key={src} src={src} alt="" className={m === mode && on ? 'on' : undefined} />
  )

  return (
    <div ref={root} className={`parallax${ready ? ' ready' : ''}`} aria-hidden="true">
      <div className="parallax-layer" style={depth(0.25)}>
        {themes.map((m) => layer(m, FRAME[m].back))}
      </div>
      <div className="parallax-layer" style={depth(0.55)}>
        {themes.flatMap((m) => scenes.map((s) => layer(m, s[m], s === scene)))}
      </div>
      <div className="parallax-layer" style={depth(1)}>
        {themes.map((m) => layer(m, FRAME[m].front))}
      </div>
    </div>
  )
}
