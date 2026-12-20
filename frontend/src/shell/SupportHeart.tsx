import { useRef, useState } from 'react'
import { Heart } from 'lucide-react'

const SUPPORT_URL = 'https://buymeacoffee.com/picajob'

/** Lets the hearts pop before the new tab covers them. Under a second, or Safari blocks the tab. */
const OPEN_AFTER_MS = 700

/** Where each heart flies from the icon (px), its size, tilt and delay (ms). */
const HEARTS = [
  { x: -54, y: -30, size: 13, tilt: -38, delay: 20 },
  { x: -36, y: -62, size: 17, tilt: -22, delay: 0 },
  { x: -10, y: -88, size: 20, tilt: -8, delay: 30 },
  { x: 8, y: -48, size: 14, tilt: 10, delay: 0 },
  { x: 30, y: -80, size: 17, tilt: 20, delay: 40 },
  { x: 48, y: -44, size: 14, tilt: 34, delay: 10 },
  { x: -22, y: -34, size: 11, tilt: -14, delay: 50 },
]

/** When each heart starts to fade (ms after the click): at random, all gone before the tab opens. */
const randomFades = () => HEARTS.map(() => 260 + Math.random() * 240)

/** The heart at the menu's foot: hearts pop out of it, then Buy Me a Coffee opens in a new tab. */
export default function SupportHeart() {
  const [burst, setBurst] = useState(0)
  const [fades, setFades] = useState<number[]>([])
  const opening = useRef(false)

  const onClick = (e: React.MouseEvent) => {
    // Modified clicks, and any click with reduced motion, are a plain link.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    if (opening.current) return
    opening.current = true
    setBurst((n) => n + 1)
    setFades(randomFades())
    window.setTimeout(() => {
      opening.current = false
      window.open(SUPPORT_URL, '_blank', 'noopener,noreferrer')
    }, OPEN_AFTER_MS)
  }

  return (
    <a
      className="support-heart"
      href={SUPPORT_URL}
      target="_blank"
      rel="noreferrer"
      title="Support Pica"
      aria-label="Support Pica on Buy Me a Coffee"
      onClick={onClick}
    >
      <Heart key={`icon-${burst}`} className={burst > 0 ? 'beat' : undefined} size={15} strokeWidth={1.9} aria-hidden="true" />
      {burst > 0 && (
        <span key={burst} className="heart-burst" aria-hidden="true">
          {HEARTS.map((h, i) => (
            <Heart
              key={h.x}
              size={h.size}
              style={
                {
                  '--x': `${h.x}px`,
                  '--y': `${h.y}px`,
                  '--tilt': `${h.tilt}deg`,
                  animationDelay: `${h.delay}ms, ${fades[i]}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}
    </a>
  )
}
