import { useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { describeError } from '../cv/api.ts'
import PlacePicker from '../places/PlacePicker.tsx'
import { findCountry, flagOf } from '../places/countries.ts'
import SaveSlide, { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'
import { type Application, type JobLocation, applicationsApi } from './api.ts'

type Props = {
  application: Application
  onChange: (application: Application) => void
}

const NOWHERE: JobLocation = { city: '', country: '' }
const same = (a: JobLocation, b: JobLocation) => a.city === b.city && a.country === b.country

/** Where the job is, as its description says, which the circled pencil overrides for this
 * application, as for the salary; the dot by the title then reverts it to the parsed value. */
export default function Location({ application, onChange }: Props) {
  const { parsed_location: parsed, location_override: override } = application
  const { city, country } = override ?? parsed ?? NOWHERE
  const { state, track } = useSaveState()
  const [error, setError] = useState<string | null>(null)
  const shown = useRef<HTMLSpanElement>(null)
  const place = [city, country].filter(Boolean).join(', ')
  const known = findCountry(country)

  const save = (location_override: JobLocation | null) => {
    setError(null)
    track(applicationsApi.setOverrides(application.id, { location_override })).then(onChange, (e) =>
      setError(describeError(e)),
    )
  }
  const original = parsed ? [parsed.city, parsed.country].filter(Boolean).join(', ') : 'none'

  return (
    <section className="app-section app-pay" aria-labelledby={`app-location-${application.id}`}>
      <h3>
        <SaveSlide
          state={state}
          revert={{
            edited: override !== null,
            onRevert: () => save(null),
            label: `Edited by you. Revert to the parsed location: ${original}`,
          }}
        >
          <span id={`app-location-${application.id}`}>Location</span>
        </SaveSlide>
      </h3>
      <SaveAnnouncement state={state} />
      <div className="app-pay-row">
        <span ref={shown} className={place ? 'app-location' : 'app-location muted'}>
          {known && <span aria-hidden="true">{flagOf(known.code)}</span>} {place || 'Unknown'}
        </span>
        <span className="app-pay-actions">
          <PlacePicker
            city={city}
            country={country}
            label="Edit the location"
            icon={<Pencil size={16} aria-hidden="true" />}
            iconClass="app-icon-btn"
            anchor={shown}
            // Picking the parsed place again drops the override instead of copying it.
            onChange={(next) => save(same(next, parsed ?? NOWHERE) ? null : next)}
          />
        </span>
      </div>
      {error && (
        <p className="error" role="alert">
          Not saved: {error}
        </p>
      )}
    </section>
  )
}
