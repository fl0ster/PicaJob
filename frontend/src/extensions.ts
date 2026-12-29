import type { ComponentType, ReactNode } from 'react'
import type { AuthState } from './auth/api.ts'
import type { LlmStatus } from './llm/api.ts'
import type { PageId } from './shell/nav.ts'

/** An entry at the bottom of the menu, under Settings. */
export type SidebarLink = {
  /** A top-level path (see auth/path.ts), opened without a reload. */
  to: string
  label: string
  icon: ReactNode
  /** Shown only when this says so (default: always). */
  show?: (auth: AuthState | null) => boolean
}

/** What a top-level path's screen gets from AuthGate. */
export type AuthRouteContext = {
  state: AuthState
  setState: (state: AuthState) => void
  /** After a sign-in or a new account: store the state and open the app's dashboard. */
  signedIn: (state: AuthState) => void
}

/** What a setup wizard gets from AuthGate. */
export type SetupWizardProps = {
  /** The account is marked as set up (`POST /api/auth/onboarded`): open the app. */
  onDone: () => void
}

/** The screen for a top-level path, or `undefined` to leave the path to AuthGate. */
export type AuthRoutes = (path: string, context: AuthRouteContext) => ReactNode | undefined

/**
 * Additions to the app, for a build that wraps it (its entry point calls `configureExtensions`
 * before `renderApp`). Without any, the app is the single-account install.
 */
export type Extensions = {
  sidebarLinks: SidebarLink[]
  /** Pages left out of the app: no tab or link, and their address opens the dashboard. Meant for tabs
   * of a group (My Profile, Settings), which must keep at least one. */
  hiddenPages: PageId[]
  /** Replaces the monthly allowance card on the Cost page. */
  allowanceCard: ComponentType | null
  /** Shown at the end of Settings → Import & Export, after the account's own export. */
  accountSection: ComponentType | null
  /** Asked first for every top-level path. */
  authRoutes: AuthRoutes | null
  /** Shown to a signed-in account not set up yet, in place of the app's own setup wizard
   * (onboarding/OnboardingWizard.tsx), whose parts it can reuse. */
  setupWizard: ComponentType<SetupWizardProps> | null
  /** The job repository is always the server's (`JOB_REPOSITORY_URL`, which must be set): the job
   * categories popup does not offer to change it. */
  fixedJobRepository: boolean
  /** One short line saying why AI features are off, when the default wording does not fit. */
  llmShortReason: ((status: LlmStatus) => string | null) | null
  /** The worker mascot's line while the LLM allowance is used up, in place of "AI features paused
   * until <the date it resets>": for an allowance that does not reset each month. */
  llmExhaustedNote: string | null
  /** Told of each crash an error boundary caught (its view then shows the error state instead). */
  onRenderError: ((error: unknown) => void) | null
}

const extensions: Extensions = {
  sidebarLinks: [],
  hiddenPages: [],
  allowanceCard: null,
  accountSection: null,
  authRoutes: null,
  setupWizard: null,
  fixedJobRepository: false,
  llmShortReason: null,
  llmExhaustedNote: null,
  onRenderError: null,
}

export function configureExtensions(more: Partial<Extensions>): void {
  Object.assign(extensions, more)
}

export const getExtensions = (): Readonly<Extensions> => extensions
