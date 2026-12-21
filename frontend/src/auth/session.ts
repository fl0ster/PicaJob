import { createContext, useContext } from 'react'
import type { AuthState } from './api.ts'

/** The sign-in state AuthGate loaded, for the app inside it. */
export const AuthContext = createContext<AuthState | null>(null)

export const useAuth = () => useContext(AuthContext)

const SIGNED_OUT = 'pica:signedout'

/** The session has ended (Sign out): AuthGate shows the sign-in screen in place of the app. */
export const signedOut = () => window.dispatchEvent(new Event(SIGNED_OUT))

export function onSignedOut(listener: () => void): () => void {
  window.addEventListener(SIGNED_OUT, listener)
  return () => window.removeEventListener(SIGNED_OUT, listener)
}
