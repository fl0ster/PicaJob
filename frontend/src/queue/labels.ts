import type { QueueJob } from './api.ts'

/**
 * How the worker status words each task (`QueueJob.kind`, the backend task's name):
 * - `label`: what is happening, short. It heads the job offer's title when the task names one
 *   ("Writing a CV" / Senior Developer), and stands alone otherwise ("Syncing the job feed").
 * - `about`: one plain sentence on what the task does, for when no job offer is named.
 * Every task the backend queues is listed: a missing one falls back to its name, made readable.
 */
const KINDS: Record<string, { label: string; about: string }> = {
  ingest_postings: { label: 'Syncing the job feed', about: 'Fetching new job offers from the feed' },
  parse_job: { label: 'Reading a job offer', about: 'Picking out its title, company and description' },
  evaluate_parse_results: { label: 'Evaluating', about: 'Scoring how well a job offer fits you' },
  evaluate_feed_job: { label: 'Evaluating', about: 'Scoring how well a job offer fits you' },
  rescore_parse_results: { label: 'Re-evaluating', about: 'Scoring a job offer again with your current settings' },
  rescore_recent_jobs: {
    label: 'Re-evaluating offers',
    about: 'Scoring the newest job offers again with your current settings',
  },
  evaluate_pending_jobs: { label: 'Evaluating offers', about: 'Scoring the job offers not scored yet' },
  enrich_job: { label: 'Reading the offer', about: 'Picking out the interview steps and technologies' },
  generate_cv: { label: 'Writing a CV', about: 'Writing a CV tailored to a job offer' },
  tailor_moved_role: { label: 'Tailoring your CV', about: 'Rewriting a position of your CV for a job offer' },
  compile_latex: { label: 'Building a PDF', about: 'Typesetting a document as a PDF' },
  import_cv: { label: 'Importing your CV', about: 'Reading your CV into your profile' },
  prepare_interview: { label: 'Preparing an interview', about: 'Making the prep sheet for an interview round' },
  assess_career_growth: { label: 'Weighing career growth', about: 'Weighing how a job offer moves your career on' },
  prefill_work_entry: { label: 'Drafting work history', about: 'Filling in a work history entry from a job offer' },
  refresh_work_journal: { label: 'Summarising your journal', about: 'Updating the summaries of your work journal' },
  check_rejection_mails: { label: 'Checking Gmail', about: 'Looking for replies to your applications' },
  cleanup_old_jobs: { label: 'Tidying up', about: 'Clearing out old job offers' },
}

/** A task name the list above misses, made readable: `archive_offers` → "Archive offers". */
function readable(kind: string): string {
  const words = kind.replace(/[_-]+/g, ' ').trim()
  return words ? words[0].toUpperCase() + words.slice(1) : 'Background task'
}

/** What a queue job is doing, short: e.g. "Evaluating" or "Writing a CV". */
export function kindLabel(job: QueueJob): string {
  return KINDS[job.kind]?.label ?? readable(job.kind)
}

/** One plain sentence on what a queue job does, e.g. "Fetching new job offers from the feed". */
export function kindAbout(job: QueueJob): string {
  return KINDS[job.kind]?.about ?? job.description
}

/** The tasks that score a job offer against the candidate profile (the first time or again). */
const SCORING = new Set(['evaluate_parse_results', 'evaluate_feed_job', 'rescore_parse_results'])

/** Whether a queue job scores one job offer: only those ride the top bar's ticker (`JobTicker`). */
export function isScoring(job: QueueJob): boolean {
  return SCORING.has(job.kind) && jobTitle(job) !== null
}

/** The job offer a queue job works on (scoring, CVs, interview prep, ... carry it), if any. */
export function jobTitle(job: QueueJob): string | null {
  return typeof job.meta.title === 'string' && job.meta.title ? job.meta.title : null
}

export function jobCompany(job: QueueJob): string | null {
  return typeof job.meta.company === 'string' && job.meta.company ? job.meta.company : null
}

/** A readable line for a queue job: the offer's title and company, else what the task does. */
export function jobLabel(job: QueueJob): string {
  const title = jobTitle(job)
  if (!title) return kindAbout(job)
  const company = jobCompany(job)
  return company ? `${title} · ${company}` : title
}
