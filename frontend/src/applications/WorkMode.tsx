import { useState } from 'react'
import { describeError } from '../cv/api.ts'
import SaveSlide, { SaveAnnouncement } from '../shell/SaveSlide.tsx'
import { useSaveState } from '../shell/useSaveState.ts'
import { type Application, type WorkMode as WorkModeKey, applicationsApi } from './api.ts'
import WorkModeSwitch from './WorkModeSwitch.tsx'

type Props = {
  application: Application
  onChange: (application: Application) => void
}

/** The job's work mode as parsed from its page, which can be overridden for this application
 * (and reset by picking the parsed one again, which a dot marks meanwhile). The title
 * shows the save. */
export default function WorkMode({ application, onChange }: Props) {
  const { parsed_work_mode: parsedMode, work_mode_override: modeOverride } = application
  const mode = modeOverride ?? parsedMode
  const { state, track } = useSaveState()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (work_mode_override: WorkModeKey | null) => {
    setBusy(true)
    setError(null)
    try {
      onChange(await track(applicationsApi.setOverrides(application.id, { work_mode_override })))
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  // Picking the parsed mode again drops the override instead of copying it. With none parsed there
  // is no such mode to pick, so clicking the chosen one unsets it.
  const unsettable = parsedMode ? null : modeOverride
  const pickMode = (key: WorkModeKey) => {
    if (key === unsettable) void save(null)
    else if (key !== mode) void save(key === parsedMode ? null : key)
  }

  return (
    <section className="app-section app-pay" aria-labelledby={`app-mode-${application.id}`}>
      <h3 id={`app-mode-${application.id}`}>
        <SaveSlide state={state}>Work mode</SaveSlide>
      </h3>
      <SaveAnnouncement state={state} />
      <WorkModeSwitch
        value={mode}
        onPick={pickMode}
        original={mode === parsedMode ? null : parsedMode}
        titleOf={(key, label) =>
          key === parsedMode ? `${label} (parsed from the job)` : key === unsettable ? `${label} (click to unset)` : label
        }
        disabled={busy}
        labelledBy={`app-mode-${application.id}`}
      />
      {error && (
        <p className="error" role="alert">
          Not saved: {error}
        </p>
      )}
    </section>
  )
}
