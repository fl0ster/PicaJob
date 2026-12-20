import { useRef, useState } from 'react'
import { Heart } from 'lucide-react'

const SUPPORT_URL = 'https://buymeacoffee.com/picajob'

/** Lets the hearts pop before the new tab covers them. Under a second, or Safari blocks the tab. */
const OPEN_AFTER_MS = 700

/** Where each heart flies from the icon (px), its size, tilt and delay (ms). */
const HEARTS = [
  { x: -30, y: -44, size: 13, tilt: -24, delay: 0 },
  { x: -12, y: -66, size: 16, tilt: -8, delay: 60 },
  { x: 8, y: -50, size: 11, tilt: 14, delay: 20 },
  { x: 24, y: -70, size: 14, tilt: 20, delay: 100 },
  { x: 36, y: -38, size: 12, tilt: 30, delay: 50 },
  { x: -42, y: -22, size: 10, tilt: -34, delay: 90 },
]

/** The heart at the menu's foot: hearts pop out of it, then Buy Me a Coffee opens in a new tab. */
export default function SupportHeart() {
  const [burst, setBurst] = useState(0)
  const opening = useRef(false)

  const onClick = (e: React.MouseEvent) => {
    // Modified clicks, and any click with reduced motion, are a plain link.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    if (opening.current) return
    opening.current = true
    setBurst((n) => n + 1)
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
      <Heart size={15} strokeWidth={1.9} aria-hidden="true" />
      {burst > 0 && (
        <span key={burst} className="heart-burst" aria-hidden="true">
          {HEARTS.map((h) => (
            <Heart
              key={h.x}
              size={h.size}
              style={
                {
                  '--x': `${h.x}px`,
                  '--y': `${h.y}px`,
                  '--tilt': `${h.tilt}deg`,
                  animationDelay: `${h.delay}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}
    </a>
  )
}
