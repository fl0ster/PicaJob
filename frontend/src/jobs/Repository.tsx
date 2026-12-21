import { useEffect, useId, useRef, useState } from 'react'
import { Database } from 'lucide-react'
import { describeError } from '../cv/api.ts'
import { useStore } from '../shell/store.ts'
import { reloadJobCategories, saveJobCategories } from './categories.ts'
import { BUNDLED_REPOSITORY, type FeedStatus, type RepositoryCheck, feedApi, feedStore } from './feed.ts'

type Health = 'ok' | 'down' | 'none' | 'unknown'

function health(feed: FeedStatus | null): Health {
  if (feed === null) return 'unknown'
  if (!feed.configured) return 'none'
  return feed.reachable ? 'ok' : 'down'
}

/** One line on the repository in use: connected, unreachable or none. */
function CurrentStatus({ feed }: { feed: FeedStatus | null }) {
  const state = health(feed)
  if (feed === null || state === 'unknown') return null
  return (
    <p className={`repo-status ${state}`} role="status">
      <span className="repo-dot" aria-hidden="true" />
      {state === 'none' ? (
        'No job repository is set, so no jobs are pulled.'
      ) : (
        <span>
          {state === 'ok' ? 'Connected to ' : "Can't reach "}
          <code>{feed.scraper_url}</code>
          {feed.url_source === 'env' && ' (the server’s default)'}
          {state === 'down' && feed.error && <span className="repo-status-error">{feed.error}</span>}
        </span>
      )}
    </p>
  )
}

function CheckResult({ check }: { check: RepositoryCheck }) {
  if (!check.ok) {
    return (
      <p className="repo-check fail" role="status">
        ✗ Connection failed: {check.error}
      </p>
    )
  }
  const plural = (n: number | null, one: string) => `${n ?? 0} ${n === 1 ? one : `${one}s`}`
  return (
    <p className="repo-check ok" role="status">
      ✓ Connected · version {check.version} · {plural(check.categories, 'category')} · {plural(check.sources, 'job board')}
    </p>
  )
}

/** The address (and token) of the job repository: test it, then save it. Saving reloads the
 * feed status and the job categories, which come from the repository. */
export function RepositoryForm({ feed, autoFocus = false }: { feed: FeedStatus | null; autoFocus?: boolean }) {
  const current = feed?.scraper_url ?? ''
  // The address typed so far; null = the one in use (which may load after the form opens).
  const [draft, setDraft] = useState<string | null>(null)
  const url = draft ?? current
  const [token, setToken] = useState('')
  const [clearToken, setClearToken] = useState(false)
  const [check, setCheck] = useState<RepositoryCheck | null>(null)
  const [busy, setBusy] = useState<'test' | 'save' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const urlId = useId()
  const tokenId = useId()

  const sameAddress = url.trim().replace(/\/+$/, '') === current
  const keepsToken = Boolean(feed?.has_token) && sameAddress && !clearToken
  // Blank keeps the saved token (or the server's); "Remove" sends an empty one.
  const tokenToSend = token.trim() ? token.trim() : clearToken ? '' : null
  const blank = url.trim() === ''
  // A blank address drops the saved one (the server's default applies again): only then.
  const canSave = !busy && (!blank || feed?.url_source === 'saved')
  const changed = !sameAddress || tokenToSend !== null

  const edited = () => {
    setCheck(null)
    setError(null)
    setSaved(false)
  }

  const test = async () => {
    setBusy('test')
    setError(null)
    try {
      setCheck(await feedApi.testRepository(url, tokenToSend))
    } catch (e) {
      setCheck(null)
      setError(describeError(e))
    } finally {
      setBusy(null)
    }
  }

  const save = async () => {
    setBusy('save')
    setError(null)
    try {
      const status = await feedApi.saveRepository(url, tokenToSend)
      feedStore.set(status)
      setDraft(null)
      setToken('')
      setClearToken(false)
      setSaved(true)
      // The categories to pick from are the repository's own.
      reloadJobCategories().catch(() => {
        /* the Jobs page shows its own error when it loads them */
      })
    } catch (e) {
      setError(`Could not save: ${describeError(e)}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <form
      className="repo-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSave) void save()
      }}
    >
      <CurrentStatus feed={feed} />

      <div className="repo-field">
        <label htmlFor={urlId} className="match-head">
          Address
        </label>
        <input
          id={urlId}
          type="url"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder={BUNDLED_REPOSITORY}
          value={url}
          onChange={(e) => {
            setDraft(e.target.value)
            edited()
          }}
        />
        {url.trim() !== BUNDLED_REPOSITORY && (
          <button
            type="button"
            className="repo-suggest"
            onClick={() => {
              setDraft(BUNDLED_REPOSITORY)
              edited()
            }}
          >
            Use the bundled repository <code>{BUNDLED_REPOSITORY}</code>
          </button>
        )}
      </div>

      <div className="repo-field">
        <label htmlFor={tokenId} className="match-head">
          Read token <span className="repo-optional">optional</span>
        </label>
        <input
          id={tokenId}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={keepsToken ? 'Saved: leave blank to keep it' : 'Only if the repository asks for one'}
          value={token}
          onChange={(e) => {
            setToken(e.target.value)
            edited()
          }}
        />
        {feed?.has_token && sameAddress && feed.url_source === 'saved' && (
          <label className="repo-clear-token">
            <input
              type="checkbox"
              checked={clearToken}
              onChange={(e) => {
                setClearToken(e.target.checked)
                edited()
              }}
            />
            Remove the saved token
          </label>
        )}
      </div>

      {check && <CheckResult check={check} />}
      {error && <p className="error">{error}</p>}
      {saved && !changed && !check && <p className="repo-check ok">Saved. New jobs arrive with the next sync.</p>}

      <div className="repo-actions">
        <button type="button" className="secondary" disabled={!!busy || blank} onClick={() => void test()}>
          {busy === 'test' ? 'Testing…' : 'Test connection'}
        </button>
        <button type="submit" className="primary" disabled={!canSave || (!changed && !blank)}>
          {busy === 'save' ? 'Saving…' : blank && feed?.url_source === 'saved' ? 'Use the server’s default' : 'Save'}
        </button>
      </div>
    </form>
  )
}

const SUMMARY: Record<Health, string> = {
  ok: 'Job repository: connected',
  down: 'Job repository: cannot be reached',
  none: 'Job repository: not set',
  unknown: 'Job repository',
}

/** The job repository as a chip next to the job-matching settings; clicking opens a popup to
 * change its address and check the connection. It stays open until closed. */
export default function RepositorySettings({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const feed = useStore(feedStore)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const state = health(feed)
  const summary = feed?.scraper_url ? `${SUMMARY[state]} (${feed.scraper_url})` : SUMMARY[state]

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && dialog && !dialog.open) dialog.showModal()
  }, [open])

  const close = () => {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <>
      <button type="button" className={`match-chip repo-chip ${state}`} onClick={onOpen} title={summary} aria-label={summary}>
        <Database size={16} aria-hidden="true" />
        <span className="repo-dot" aria-hidden="true" />
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          className="company-dialog match-dialog repo-dialog"
          onClose={onClose}
          onClick={(e) => e.target === dialogRef.current && close()}
          aria-labelledby="repo-dialog-title"
        >
          <header className="company-dialog-head">
            <div>
              <h2 id="repo-dialog-title">Job repository</h2>
              <p className="cat-subtitle">Jobs, and the categories you can pick, come from here.</p>
            </div>
            <button type="button" className="secondary small company-dialog-close" onClick={close} aria-label="Close">
              ✕
            </button>
          </header>
          <div className="company-dialog-body match-body">
            <RepositoryForm feed={feed} autoFocus={!feed?.configured} />
          </div>
        </dialog>
      )}
    </>
  )
}

/** First visit without a repository: ask for one before the job categories (they are the
 * repository's), or skip (then no jobs are pulled until one is chosen). */
export function RepositorySetup() {
  const feed = useStore(feedStore)
  const [skipping, setSkipping] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const skip = async () => {
    setSkipping(true)
    setError(null)
    try {
      await saveJobCategories([])
    } catch (e) {
      setError(`Could not skip: ${describeError(e)}`)
      setSkipping(false)
    }
  }

  return (
    <section className="cat-setup repo-setup" aria-labelledby="repo-setup-title">
      <div>
        <h2 id="repo-setup-title">Connect a job repository</h2>
        <p className="cat-subtitle">
          Pica pulls jobs from a job repository. Enter its address, test the connection and save; then pick the job
          categories it offers.
        </p>
      </div>
      <RepositoryForm feed={feed} autoFocus />
      {error && <p className="error">{error}</p>}
      <div className="cat-actions">
        <button type="button" className="secondary" disabled={skipping} onClick={() => void skip()}>
          Skip: I’ll add jobs myself
        </button>
      </div>
    </section>
  )
}
