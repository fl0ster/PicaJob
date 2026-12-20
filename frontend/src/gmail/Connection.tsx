import { type FormEvent, type ReactNode, useState } from 'react'
import { Check, ChevronRight, Copy, ExternalLink, Pencil, ShieldCheck } from 'lucide-react'
import { type ConnectionTest, gmailMonitorApi, type MonitorSettings, SCRIPT_URL_PATTERN } from './api.ts'
import { errorMessage } from './format.ts'
import '../shell/clickable.css'
import '../shell/editToggle.css'

const COPIED_FOR_MS = 2000

/** Copies the script (it carries the secret), or shows it, selected, where the browser can't copy. */
function CopyScript({ onCopied, children }: { onCopied?: () => void; children?: ReactNode }) {
  const [script, setScript] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const copy = async () => {
    setError(null)
    let text: string
    try {
      text = await gmailMonitorApi.script()
    } catch (e) {
      setError(`Could not load the script: ${errorMessage(e)}`)
      return
    }
    onCopied?.()
    try {
      await navigator.clipboard.writeText(text)
      setScript(null)
      setCopied(true)
      window.setTimeout(() => setCopied(false), COPIED_FOR_MS)
    } catch {
      // The clipboard needs https or localhost, which a home server often isn't.
      setScript(text)
    }
  }

  return (
    <>
      <div className="gm-actions">
        <button type="button" className="gm-button" onClick={() => void copy()}>
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy script'}
        </button>
        {children}
      </div>
      {error && <p className="error">{error}</p>}
      {script && (
        <label className="gm-script">
          Your browser can’t copy it here. Copy it yourself:
          <textarea readOnly autoFocus value={script} rows={8} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </>
  )
}

/** The web app URL with its button: checked, saved, then tried out. */
function UrlForm({ settings, onConnect }: { settings: MonitorSettings; onConnect: (url: string) => Promise<void> }) {
  const [url, setUrl] = useState(settings.script_url)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next = url.trim()
    if (!SCRIPT_URL_PATTERN.test(next)) {
      setError('It should look like https://script.google.com/macros/s/…/exec')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onConnect(next)
    } catch (err) {
      setError(`Could not save: ${errorMessage(err)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="gm-url" noValidate onSubmit={(e) => void submit(e)}>
      <input
        type="url"
        value={url}
        aria-label="Web app URL"
        aria-invalid={error !== null}
        placeholder="https://script.google.com/macros/s/…/exec"
        onChange={(e) => setUrl(e.target.value)}
      />
      <button type="submit" disabled={busy || !url.trim()}>
        {busy ? 'Connecting…' : 'Connect'}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

/** The monitored address. It is edited in the personal details: the chevron by the pencil says it leads there. */
function Address({ email, onOpenDetails }: { email: string; onOpenDetails: () => void }) {
  return (
    <div className="gm-address">
      <b>{email}</b>
      <button
        type="button"
        className="icon-button edit-pen gm-edit-elsewhere"
        title="Change it in Personal details"
        aria-label="Change the address in Personal details"
        onClick={onOpenDetails}
      >
        <Pencil size={16} aria-hidden="true" />
        <ChevronRight className="open-chevron" size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: ReactNode }) {
  return (
    <li className={`gm-step${done ? ' done' : ''}`}>
      <span className="gm-step-mark" aria-hidden="true">
        {done ? <Check size={15} strokeWidth={3} /> : n}
      </span>
      <div className="gm-step-body">
        <h4>
          {title}
          {done && <span className="sr-only"> (done)</span>}
        </h4>
        {children}
      </div>
    </li>
  )
}

type Props = {
  settings: MonitorSettings
  onOpenDetails: () => void
  onConnect: (url: string) => Promise<void>
}

/** Shown until the monitor is connected: four steps, from the address to the URL. */
export function Setup({ settings, onOpenDetails, onConnect }: Props) {
  const [copied, setCopied] = useState(false)
  return (
    <section className="cs-card" aria-labelledby="gm-setup-title">
      <header className="cs-card-head">
        <h3 id="gm-setup-title">Connect your Gmail</h3>
      </header>
      <p className="gm-safe">
        <ShieldCheck size={16} aria-hidden="true" />
        Pica never sees your password. Your own script shows it unread mail that looks job-related, never sign-in codes.
      </p>
      <ol className="gm-steps">
        <Step n={1} title="Your Gmail address" done={!!settings.email}>
          {settings.email ? (
            <Address email={settings.email} onOpenDetails={onOpenDetails} />
          ) : (
            <div className="gm-actions">
              <button type="button" onClick={onOpenDetails}>
                Add it in Personal details
              </button>
            </div>
          )}
        </Step>
        <Step n={2} title="Paste the script" done={copied}>
          <p>
            Open Apps Script with that account, replace everything in <code>Code.gs</code>, save.
          </p>
          <CopyScript onCopied={() => setCopied(true)}>
            <a
              className="button secondary gm-button"
              href="https://script.google.com/home/projects/create"
              target="_blank"
              rel="noreferrer"
            >
              Open Apps Script <ExternalLink size={14} aria-hidden="true" />
            </a>
          </CopyScript>
        </Step>
        <Step n={3} title="Deploy it">
          <p className="gm-path">
            <b>Deploy</b> › <b>New deployment</b> › <b>Web app</b>
          </p>
          <dl className="gm-deploy">
            <div>
              <dt>Execute as</dt>
              <dd>Me</dd>
            </div>
            <div>
              <dt>Who has access</dt>
              <dd>Anyone</dd>
            </div>
          </dl>
          <p>
            “Anyone” still needs the secret in your script. If Google warns about an unverified app, it’s yours:{' '}
            <b>Advanced</b> › <b>Go to project</b>.
          </p>
        </Step>
        <Step n={4} title="Paste the web app URL" done={!!settings.script_url}>
          <UrlForm settings={settings} onConnect={onConnect} />
        </Step>
      </ol>
    </section>
  )
}

/** Shown once connected: the account, a test, and the rarely needed script upkeep folded away. */
export function Connected({
  settings,
  onOpenDetails,
  onConnect,
  test,
  testing,
  onTest,
  onRotate,
}: Props & { test: ConnectionTest | null; testing: boolean; onTest: () => void; onRotate: () => void }) {
  return (
    <section className="cs-card" aria-labelledby="gm-connection-title">
      <header className="cs-card-head">
        <h3 id="gm-connection-title">Connection</h3>
      </header>
      <div className="gm-account">
        <Address email={settings.email} onOpenDetails={onOpenDetails} />
        <button type="button" className="secondary" disabled={testing} onClick={onTest}>
          {testing ? 'Testing…' : 'Test connection'}
        </button>
        <p role="status" className="gm-test">
          {test?.ok && (
            <span className="gm-ok">
              <Check size={15} strokeWidth={3} aria-hidden="true" /> It works
            </span>
          )}
          {test && !test.ok && <span className="error">{test.error ?? 'Connection failed'}</span>}
        </p>
      </div>
      <details className="gm-upkeep">
        <summary>Update the script</summary>
        <ol className="gm-steps">
          <Step n={1} title="Paste the script again">
            <CopyScript key={settings.secret_hint}>
              <button
                type="button"
                className="secondary"
                title={`The current secret ends in ${settings.secret_hint}`}
                onClick={() => {
                  if (window.confirm('Make a new secret? Checks stop until you paste the new script.')) onRotate()
                }}
              >
                New secret
              </button>
            </CopyScript>
          </Step>
          <Step n={2} title="Deploy a new version">
            <p className="gm-path">
              <b>Deploy</b> › <b>Manage deployments</b> › <b>Edit</b> › <b>New version</b>
            </p>
          </Step>
          <Step n={3} title="Only if the URL changed">
            <UrlForm key={settings.script_url} settings={settings} onConnect={onConnect} />
          </Step>
        </ol>
      </details>
    </section>
  )
}
