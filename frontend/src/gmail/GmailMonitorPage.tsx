import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import '../cv-settings/cv-settings.css'
import './gmail.css'
import {
  type ConnectionTest,
  gmailMonitorApi,
  type MonitorJob,
  type MonitorSettings,
  type MonitorSettingsUpdate,
} from './api.ts'
import Activity from './Activity.tsx'
import { Connected, Setup } from './Connection.tsx'
import MailFlow from './MailFlow.tsx'
import MonitorStatus from './MonitorStatus.tsx'
import Tuning from './Tuning.tsx'
import { errorMessage } from './format.ts'
import { notifyApplicationsChanged } from '../applications/api.ts'
import ErrorState from '../mascot/ErrorState.tsx'
import LoadingState from '../shell/LoadingState.tsx'
import { qk, queryClient } from '../shell/queryClient.ts'
import { createStore, useStore } from '../shell/store.ts'
import { isTerminal } from '../queue/api.ts'

/** The last started check, kept outside the page so leaving it and coming back still shows
 * a running check (and follows it to the end). */
const monitorJobStore = createStore<MonitorJob | null>(null)

/** Follows a check job (polling once a second) until it reaches a terminal state. */
function useMonitorJob(onFinished: () => void) {
  const job = useStore(monitorJobStore)
  const setJob = monitorJobStore.set
  const jobId = job?.job_id
  const done = job ? isTerminal(job.status) : false

  useEffect(() => {
    if (!jobId || done) return
    let cancelled = false
    let timer: number | undefined
    const poll = async () => {
      try {
        const info = await gmailMonitorApi.job(jobId)
        if (cancelled) return
        monitorJobStore.set(info)
        if (isTerminal(info.status)) onFinished()
        else timer = window.setTimeout(poll, 1000)
      } catch {
        if (!cancelled) timer = window.setTimeout(poll, 2000)
      }
    }
    timer = window.setTimeout(poll, 500)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [jobId, done, onFinished])

  return { job, setJob, running: !!job && !done }
}

const setSettings = (next: MonitorSettings) => queryClient.setQueryData(qk.gmail.settings, next)

/** Saves run one at a time: each answer holds every setting, so a late one can't undo a newer one on screen. */
let saves: Promise<unknown> = Promise.resolve()
function save(patch: MonitorSettingsUpdate): Promise<void> {
  const run = saves.then(async () => setSettings(await gmailMonitorApi.update(patch))).then(() => {})
  saves = run.catch(() => {})
  return run
}

function refresh() {
  void queryClient.invalidateQueries({ queryKey: qk.gmail.all })
}

function onCheckFinished() {
  refresh()
  notifyApplicationsChanged()
}

/** Until connected: how to connect and what it does. From then on: is it running, what it does, its settings. */
export default function GmailMonitorPage({ onOpenDetails }: { onOpenDetails: () => void }) {
  // Shown from the cache straight away, reloaded on entry and after a check.
  const settingsQuery = useQuery({
    queryKey: qk.gmail.settings,
    queryFn: ({ signal }) => gmailMonitorApi.settings(signal),
  })
  const mailsQuery = useQuery({ queryKey: qk.gmail.mails, queryFn: ({ signal }) => gmailMonitorApi.mails(signal) })
  const settings = settingsQuery.data
  const mails = mailsQuery.data
  const loadFailed = settingsQuery.error ?? mailsQuery.error
  const loadError = loadFailed && `Could not load the Gmail monitor: ${errorMessage(loadFailed)}`
  /** Turning it on or off, starting a check or changing the secret failed. */
  const [actionError, setActionError] = useState<string | null>(null)
  const error = actionError ?? loadError
  const [test, setTest] = useState<ConnectionTest | null>(null)
  const [testing, setTesting] = useState(false)
  const { job, setJob, running } = useMonitorJob(onCheckFinished)

  /** Runs one of the page's actions, showing why it failed. */
  const act = (what: string, action: () => Promise<void>) => {
    setActionError(null)
    action().catch((e) => setActionError(`Could not ${what}: ${errorMessage(e)}`))
  }

  const runTest = async () => {
    setTesting(true)
    setTest(null)
    try {
      setTest(await gmailMonitorApi.test())
    } catch (e) {
      setTest({ ok: false, email: null, matches_configured: false, error: errorMessage(e) })
    } finally {
      setTesting(false)
    }
  }

  const connect = async (script_url: string) => {
    await save({ script_url })
    await runTest()
  }

  if (!settings || !mails) {
    return loadError && !settingsQuery.isFetching && !mailsQuery.isFetching ? (
      <ErrorState errors={loadError} onRetry={refresh} />
    ) : (
      <LoadingState />
    )
  }

  const { configured } = settings
  return (
    <div className="cs-page">
      {(configured || settings.enabled) && (
        <MonitorStatus
          settings={settings}
          job={job}
          running={running}
          onToggle={(enabled) => act(enabled ? 'turn it on' : 'turn it off', () => save({ enabled }))}
          onRun={() => act('start the check', async () => setJob(await gmailMonitorApi.run()))}
        />
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!configured && <Setup settings={settings} onOpenDetails={onOpenDetails} onConnect={connect} />}
      <MailFlow settings={settings} onSave={save} />
      {configured && (
        <>
          <Tuning settings={settings} onSave={save} />
          <Connected
            settings={settings}
            onOpenDetails={onOpenDetails}
            onConnect={connect}
            test={test}
            testing={testing}
            onTest={() => void runTest()}
            onRotate={() =>
              act('make a new secret', async () => {
                setSettings(await gmailMonitorApi.rotateSecret())
                setTest(null)
              })
            }
          />
        </>
      )}
      {(configured || mails.length > 0) && <Activity mails={mails} />}
    </div>
  )
}
