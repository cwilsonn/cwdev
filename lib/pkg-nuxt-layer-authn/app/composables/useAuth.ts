import { safeRedirect } from '../../src/access'

declare module '#app' {
  interface RuntimeNuxtHooks {
    /** The signed-in user changed (sign-in, sign-up, sign-out). Re-read anything that belongs to the previous user. */
    'auth:changed': () => void | Promise<void>
  }
}

export interface AuthUser {
  id: string
  name: string
  email: string
  image?: string | null
  role?: string | null
}

// `loaded` rides the SSR payload, so the browser knows whether the server already answered and only asks when
// it did not (SPA, `ssr: false` routes). Only user fields are kept: the session token never enters the payload.
export const useSessionUser = () => useState<AuthUser | null>('auth:user', () => null)
export const useAuthLoaded = () => useState<boolean>('auth:loaded', () => false)

/** Re-read the session from the server (the auth plugin does it once per load; call it after a profile change). */
export async function refreshSession() {
  const user = useSessionUser()
  const loaded = useAuthLoaded()
  try {
    const data = await useRequestFetch()<{ user?: AuthUser } | null>('/api/auth/get-session')
    const found = data?.user
    user.value = found ? { id: found.id, name: found.name, email: found.email, image: found.image ?? null, role: found.role ?? null } : null
    loaded.value = true
  }
  catch (error) {
    // An outage is not "signed out": keep what is there and let the browser ask again.
    console.error('[authn] could not load the session', error)
  }
}

/** Drop what belonged to the previous user: Nuxt's fetched data, then everyone listening to `auth:changed`. */
export async function notifyAuthChanged() {
  clearNuxtData()
  await useNuxtApp().callHook('auth:changed')
}

export interface AuthResult {
  /** A message to show the user, or null on success. */
  error: string | null
}

/**
 * The signed-in user and the actions that change it. Signing in or out happens in place: the session is
 * re-read, cached data is cleared, and `auth:changed` is called so other layers (authz permissions, the app's
 * query cache) drop what belonged to the previous user, all before the next page renders. Other tabs of the
 * browser are told (see `useAuthSync`) and do the same.
 */
export function useAuth() {
  const nuxtApp = useNuxtApp()
  const config = useAuthConfig()
  const user = useSessionUser()
  const isAuthenticated = computed(() => !!user.value)
  const client = useAuthClient()
  const sync = useAuthSync()
  // The actions below await the network, after which Nuxt's composables need the app context handed back.
  const inApp = <T>(fn: () => T) => nuxtApp.runWithContext(fn)

  async function changed() {
    await inApp(refreshSession)
    await inApp(notifyAuthChanged)
    sync.announce()
  }

  async function signIn(email: string, password: string, redirect?: unknown): Promise<AuthResult> {
    const { error } = await client.signIn.email({ email, password })
    if (error) return { error: error.message || 'Could not sign in' }
    await changed()
    inApp(() => clearError())
    await inApp(() => navigateTo(safeRedirect(redirect, config.homePath, config.routes)))
    return { error: null }
  }

  async function signUp(name: string, email: string, password: string, redirect?: unknown): Promise<AuthResult> {
    // better-auth signs the new user in, so the session is there to read.
    const { error } = await client.signUp.email({ name, email, password })
    if (error) return { error: error.message || 'Could not create the account' }
    await changed()
    inApp(() => clearError())
    await inApp(() => navigateTo(safeRedirect(redirect, config.homePath, config.routes)))
    return { error: null }
  }

  async function signOut() {
    await client.signOut()
    user.value = null
    // Leave the signed-in page first: clearing while it is mounted would refetch, answer 401 and toast.
    inApp(() => clearError())
    await inApp(() => navigateTo(config.routes.login))
    await inApp(notifyAuthChanged)
    sync.announce()
  }

  return { user, isAuthenticated, signIn, signUp, signOut, refresh: refreshSession }
}
