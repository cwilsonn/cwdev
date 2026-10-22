export interface AuthUser {
  id: string
  name: string
  email: string
  image?: string | null
  role?: string | null
}

// `loaded` rides the SSR payload, so the browser knows whether the server already answered and only asks when
// it did not (SPA, `ssr: false` routes). Only user fields are kept: the session token never enters the payload.
const useSessionUser = () => useState<AuthUser | null>('auth:user', () => null)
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

/**
 * The signed-in user. Signing in or out is a full page load (`navigateTo(..., { external: true })`) so that
 * everything keyed to the previous user (permissions, cached queries) starts clean.
 */
export function useAuth() {
  const user = useSessionUser()
  const isAuthenticated = computed(() => !!user.value)

  async function signOut() {
    await useAuthClient().signOut()
    await navigateTo('/auth/login', { external: true })
  }

  return { user, isAuthenticated, signOut, refresh: refreshSession }
}
