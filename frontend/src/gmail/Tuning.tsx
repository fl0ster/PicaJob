import { useEffect, useRef, useState } from 'react'
import {
  DEFAULT_INTERVAL_MINUTES,
  DEFAULT_LOOKBACK_DAYS,
  DEFAULT_THRESHOLD_PERCENT,
  MAX_LOOKBACK_DAYS,
  type MonitorSettings,
  type SaveSettings,
} from './api.ts'
import { errorMessage, plural } from './format.ts'
import { Slider } from '../cv-settings/RangeSlider.tsx'
import SaveSlide, { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'

/** How long a slider rests before its value is saved (it changes on every step of a drag). */
const SAVE_DELAY_MS = 600

const HOUR = 60
const DAY = 24 * HOUR
const INTERVALS = [1, 2, 5, 10, 15, 30, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY]
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const LOOKBACKS = range(1, MAX_LOOKBACK_DAYS)
const PERCENTS = range(50, 100)

function interval(minutes: number): string {
  if (minutes < HOUR) return `${Math.round(minutes)} min`
  if (minutes % DAY === 0) return plural(minutes / DAY, 'day')
  return `${Number((minutes / HOUR).toFixed(1))} h`
}
const days = (n: number) => plural(n, 'day')
const percent = (n: number) => `${n}%`

type Props = {
  title: string
  hint: string
  value: number
  /** The values the slider stops at; a saved value between them gets a stop of its own. */
  stops: number[]
  defaultValue: number
  format: (value: number) => string
  onSave: (value: number) => Promise<void>
}

/** One number on a slider, saved once it rests. */
function SliderCard({ title, hint, value, stops, defaultValue, format, onSave }: Props) {
  const { state, track } = useSaveState()
  const [shown, setShown] = useState(value)
  const [error, setError] = useState<string | null>(null)
  // A change is still waiting to be saved, or being saved: a reload must not move the handle.
  const [waiting, setWaiting] = useState(false)
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    if (!waiting) setShown(value)
  }

  const timer = useRef<number | null>(null)
  const pending = useRef<(() => void) | null>(null)
  // Leaving the page with a value still waiting saves it then.
  useEffect(
    () => () => {
      if (timer.current === null) return
      window.clearTimeout(timer.current)
      pending.current?.()
    },
    [],
  )

  const change = (next: number) => {
    setShown(next)
    setWaiting(true)
    setError(null)
    const save = () => {
      timer.current = null
      track(onSave(next))
        .catch((e) => setError(errorMessage(e)))
        .finally(() => {
          if (pending.current === save) setWaiting(false)
        })
    }
    pending.current = save
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(save, SAVE_DELAY_MS)
  }

  const all = stops.includes(value) ? stops : [...stops, value].sort((a, b) => a - b)
  const last = all.length - 1
  // While a save settles, the value shown can be one that has just lost its stop.
  const index = Math.max(0, all.findLastIndex((stop) => stop <= shown))

  return (
    <section className="cs-card">
      <header className="cs-card-head">
        <h3>
          <SaveSlide state={state}>{title}</SaveSlide>
        </h3>
        <SaveAnnouncement state={state} />
        <output className="cs-value">{format(shown)}</output>
      </header>
      <Slider
        min={0}
        max={last}
        step={1}
        value={index}
        onChange={(i) => change(all[i])}
        defaultValue={all.indexOf(defaultValue)}
        label={title}
        valueText={(i) => format(all[i])}
      />
      <div className="cs-ends" aria-hidden="true">
        <span>{format(all[0])}</span>
        <span>{format(all[last])}</span>
      </div>
      {error ? (
        <p className="error" role="alert">
          Not saved: {error}
        </p>
      ) : (
        <p className="cs-hint">{hint}</p>
      )}
    </section>
  )
}

/** How often, how far back and how sure. */
export default function Tuning({ settings, onSave }: { settings: MonitorSettings; onSave: SaveSettings }) {
  return (
    <div className="gm-tuning">
      <SliderCard
        title="Check every"
        hint="Each mail is read only once."
        value={settings.interval_seconds / 60}
        stops={INTERVALS}
        defaultValue={DEFAULT_INTERVAL_MINUTES}
        format={interval}
        onSave={(minutes) => onSave({ interval_seconds: Math.round(minutes * 60) })}
      />
      <SliderCard
        title="Look back"
        hint="Older mail is skipped."
        value={settings.lookback_days}
        stops={LOOKBACKS}
        defaultValue={DEFAULT_LOOKBACK_DAYS}
        format={days}
        onSave={(lookback_days) => onSave({ lookback_days })}
      />
      <SliderCard
        title="Sure it’s a rejection"
        hint="Less sure than this, nothing is rejected."
        value={Math.round(settings.threshold * 1000) / 10}
        stops={PERCENTS}
        defaultValue={DEFAULT_THRESHOLD_PERCENT}
        format={percent}
        onSave={(pct) => onSave({ threshold: pct / 100 })}
      />
    </div>
  )
}
