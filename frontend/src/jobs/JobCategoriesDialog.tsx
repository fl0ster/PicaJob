import { useCallback, useEffect, useRef, useState } from 'react'
import { describeError } from '../cv/api.ts'
import { getExtensions } from '../extensions.ts'
import { useStore } from '../shell/store.ts'
import CategoryPicker from './CategoryPicker.tsx'
import {
  jobCategoriesStore,
  loadJobCategories,
  saveJobCategories,
  scored,
} from './categories.ts'
import ErrorState from '../mascot/ErrorState.tsx'
import { loadFeed } from './feed.ts'
import { RepositorySection } from './Repository.tsx'

/** Popup to opt in to or out of job categories later (from the add-job pill or the empty feed).
 * The job repository they come from is set up here too, folded away while it works (unless a
 * wrapping build fixed it: `fixedJobRepository`). */
export default function JobCategoriesDialog({ onClose }: { onClose: () => void }) {
  const data = useStore(jobCategoriesStore)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    loadJobCategories().catch((e) => setError(`Could not load the categories: ${describeError(e)}`))
  }, [])

  useEffect(() => {
    dialogRef.current?.showModal()
    if (jobCategoriesStore.get() === undefined) load()
    loadFeed().catch(() => {
      /* the section shows the last status */
    })
  }, [load])

  const retry = () => {
    setError(null)
    load()
  }

  // The categories toggled so far; null until the first toggle. Saved when the popup closes.
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const before = new Set(data?.selected ?? [])
  const selected = picked ?? before
  const changed = picked !== null && (picked.size !== before.size || [...picked].some((k) => !before.has(k)))

  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev ?? before)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const dismiss = () => {
    dialogRef.current?.close()
    onClose()
  }

  /** Commit the toggles, if any, then close. A failed save keeps the popup open with the
   * error; closing it again then discards the changes. */
  const close = async () => {
    if (saving) return
    if (!changed || saveError) return dismiss()
    setSaving(true)
    try {
      await saveJobCategories([...selected])
      dismiss()
    } catch (e) {
      setSaveError(`Could not save: ${describeError(e)}. Close again to discard the changes.`)
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="company-dialog match-dialog cat-dialog"
      onCancel={(e) => {
        e.preventDefault()
        void close()
      }}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && void close()}
      aria-labelledby="cat-dialog-title"
      aria-busy={saving}
    >
      <header className="company-dialog-head">
        <div>
          <h2 id="cat-dialog-title">Job categories</h2>
          <p className="cat-subtitle">Only these jobs are pulled and scored.</p>
        </div>
        <button
          type="button"
          className="secondary small company-dialog-close"
          onClick={() => void close()}
          disabled={saving}
          aria-label="Close"
        >
          {saving ? <span className="spinner" aria-hidden="true" /> : '✕'}
        </button>
      </header>
      <div className="company-dialog-body match-body">
        {!getExtensions().fixedJobRepository && (
          <RepositorySection
            // Another repository has other categories: toggles made for the old one are dropped.
            onSaved={() => {
              setPicked(null)
              setSaveError(null)
            }}
          />
        )}
        {data ? (
          <>
            {!data.repository_configured ? (
              <p className="cat-note">Set up a job repository above; its categories show here.</p>
            ) : data.repository_error ? (
              <p className="cat-note warn">
                {data.categories.length > 0
                  ? "The job repository can't be reached: these are its categories from the last visit."
                  : "The job repository can't be reached, so its categories are unknown."}
              </p>
            ) : null}
            {data.repository_configured && !data.has_work_history && (
              <p className="cat-note">Add your work history to see match %.</p>
            )}
            <CategoryPicker
              // Sorted once scores exist; random until then (re-mounted when they arrive).
              key={scored(data) ? 'scored' : 'unscored'}
              categories={data.categories}
              selected={selected}
              onToggle={toggle}
              grouped
            />
            {saveError && <p className="error">{saveError}</p>}
            {selected.size === 0 && data.repository_configured && <p className="cat-warning">No new jobs will be pulled</p>}
          </>
        ) : error ? (
          <ErrorState variant="inline" errors={error} onRetry={retry} />
        ) : (
          <p className="cat-loading">
            <span className="spinner" aria-hidden="true" /> Loading…
          </p>
        )}
      </div>
    </dialog>
  )
}
