import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { notifyApplicationsChanged } from '../applications/api.ts'
import NotesEditor from '../notes/NotesEditor.tsx'
import { CompanyTagBadge } from './CompanyTag.tsx'
import './companies.css'
import './tags.css'
import { getCompany, updateCompanyNotes, type CompanyDetail } from './api.ts'
import { setCompanyFilteredOut, useCompanyFilteredOut } from './tags.ts'
import { describeError } from '../cv/api.ts'
import EmptyState from '../mascot/EmptyState.tsx'
import ErrorState from '../mascot/ErrorState.tsx'
import JobLink from '../jobs/JobLink.tsx'
import EyeSwitch from '../shell/EyeSwitch.tsx'
import LoadingState from '../shell/LoadingState.tsx'
import { pageHref } from '../shell/nav.ts'
import { RowChevron } from '../shell/OpenChevron.tsx'
import { openOnClick } from '../shell/openOnClick.ts'
import { qk, queryClient } from '../shell/queryClient.ts'

const JOBS_LIMIT = 10

function formatDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString()
}

type Props = {
  companyId: string
  onClose: () => void
}

/** Popup with a company's tag, notes and most recently parsed jobs. */
export default function CompanyDialog({ companyId, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  // Shown from the cache straight away when the company was opened before; reloaded on opening.
  const query = useQuery({
    queryKey: qk.companies.detail(companyId),
    queryFn: ({ signal }) => getCompany(companyId, JOBS_LIMIT, signal),
  })
  const detail = query.data ?? null
  const error = query.error && `Could not load the company: ${query.error.message}`
  const [savingFilter, setSavingFilter] = useState(false)
  const [filterError, setFilterError] = useState<string | null>(null)
  const filteredOut = useCompanyFilteredOut(companyId, detail?.filtered_out)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const closeOnBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === ref.current) onClose()
  }

  const openJob = (jobId: number) => {
    window.location.assign(pageHref('jobs', jobId))
    onClose()
  }

  const filterOut = async (next: boolean) => {
    // Not disabled while it saves: that would drop the keyboard focus.
    if (savingFilter) return
    setSavingFilter(true)
    setFilterError(null)
    try {
      await setCompanyFilteredOut(companyId, next, filteredOut)
    } catch (err) {
      setFilterError(describeError(err))
    } finally {
      setSavingFilter(false)
    }
  }

  return (
    <dialog
      ref={ref}
      className="company-dialog company-details"
      onClose={onClose}
      onClick={closeOnBackdrop}
      aria-labelledby="company-dialog-title"
    >
      <header className="company-dialog-head">
        <div className="company-dialog-title">
          <h2 id="company-dialog-title">{detail?.name ?? 'Company'}</h2>
          {detail && (
            <div className="company-dialog-meta">
              <CompanyTagBadge companyId={detail.id} tag={detail.tag} filteredOut={detail.filtered_out} />
              <span>
                {detail.job_count} {detail.job_count === 1 ? 'job' : 'jobs'}
              </span>
              <span>First seen {formatDate(detail.created_at)}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          className="secondary small company-dialog-close"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>
      </header>

      <div className="company-dialog-body">
        <ErrorState variant="inline" errors={error} />
        {!detail && !error && <LoadingState variant="detail" />}

        {detail && (
          <>
            <section>
              <h3>Notes</h3>
              <NotesEditor
                label="Company notes"
                value={detail.notes}
                placeholder="Notes about this company"
                onSave={async (notes) => {
                  const updated = await updateCompanyNotes(detail.id, notes)
                  queryClient.setQueryData<CompanyDetail>(qk.companies.detail(companyId), (prev) =>
                    prev ? { ...prev, notes: updated.notes } : prev,
                  )
                  // Applications show the company's notes too.
                  notifyApplicationsChanged()
                }}
              />
            </section>

            <section>
              <h3>
                Recent jobs
                {detail.job_count > detail.jobs.length && (
                  <span className="company-jobs-count">
                    {detail.jobs.length} of {detail.job_count}
                  </span>
                )}
              </h3>
              {detail.jobs.length === 0 ? (
                <EmptyState variant="inline">No parsed jobs yet.</EmptyState>
              ) : (
                <ul className="company-jobs">
                  {detail.jobs.map((job) => (
                    <li
                      key={job.parse_result_id}
                      className="clickable-row"
                      onClick={openOnClick(() => openJob(job.job_id))}
                    >
                      <div className="company-job-head">
                        <a
                          className="company-job-title item-title"
                          href={pageHref('jobs', job.job_id)}
                          onClick={(e) => {
                            // A new tab or window leaves the popup open.
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                            e.preventDefault()
                            openJob(job.job_id)
                          }}
                        >
                          {job.title || job.link}
                        </a>
                        <JobLink href={job.link} title={job.title} />
                      </div>
                      <span className="company-job-meta">
                        {job.source} · {formatDate(job.parsed_at)}
                      </span>
                      <RowChevron />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      {detail && (
        <footer className="company-dialog-foot">
          <EyeSwitch checked={filteredOut} onChange={(next) => void filterOut(next)}>
            Filter out jobs from this company
          </EyeSwitch>
          {filterError && (
            <p className="error" role="alert">
              Not saved: {filterError}
            </p>
          )}
        </footer>
      )}
    </dialog>
  )
}
