import { ExternalLink } from 'lucide-react'
import type { KeyboardEvent, MouseEvent } from 'react'
import './jobLink.css'

type Props = {
  href: string
  title: string | null
  /** Inside a `<button>` (a list row), where an `<a>` is not allowed: a span acting as a link. */
  nested?: boolean
}

/** Circle button (the look of the edit pencil) that opens the offer itself in a new tab. */
export default function JobLink({ href, title, nested = false }: Props) {
  const label = `Open the offer${title ? ` for ${title}` : ''} in a new tab`
  const icon = <ExternalLink size={16} aria-hidden="true" />
  if (!nested) {
    return (
      <a className="job-link" href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} data-no-drag>
        {icon}
      </a>
    )
  }
  const open = (e: MouseEvent | KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()
    window.open(href, '_blank', 'noopener,noreferrer')
  }
  return (
    <span
      className="job-link"
      role="link"
      tabIndex={0}
      title={label}
      aria-label={label}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter') open(e)
      }}
    >
      {icon}
    </span>
  )
}
