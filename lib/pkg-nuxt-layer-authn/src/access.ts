/**
 * Page access policy, framework-free so it can be tested: given a route, what its page meta asks for and
 * whether somebody is signed in, where (if anywhere) the visitor is sent.
 *
 *  - `required`: a signed-in user only; a visitor goes to the sign-in page and comes back afterwards.
 *  - `guest`: the sign-in family; a signed-in user goes home.
 *  - `public`: everyone.
 */
export type PageAccess = 'required' | 'guest' | 'public'

export const LOGIN_PATH = '/auth/login'
export const HOME_PATH = '/'

export interface RouteInput {
  path: string
  fullPath: string
  /** `definePageMeta({ auth })` of the matched page. */
  access?: unknown
  signedIn: boolean
  /** App-wide default for pages that declare nothing. */
  defaultAccess: PageAccess
}

export function isPageAccess(value: unknown): value is PageAccess {
  return value === 'required' || value === 'guest' || value === 'public'
}

/** What a page asks for: its own meta, else `/auth/**` is guest-only, else the app default. */
export function accessFor(path: string, access: unknown, defaultAccess: PageAccess): PageAccess {
  if (isPageAccess(access)) return access
  if (path === '/auth' || path.startsWith('/auth/')) return 'guest'
  return defaultAccess
}

/** A same-origin path to return to after sign-in; anything else (absolute URLs, `//host`) falls back to home. */
export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string') return HOME_PATH
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return HOME_PATH
  // Control characters make browsers treat "/\t/evil.example" as "//evil.example".
  if (/[\u0000-\u001f]/.test(value)) return HOME_PATH
  return value
}

/** The path to redirect to, or null to let the navigation proceed. */
export function redirectFor(input: RouteInput): string | null {
  const access = accessFor(input.path, input.access, input.defaultAccess)
  if (access === 'required' && !input.signedIn) {
    return input.fullPath === HOME_PATH ? LOGIN_PATH : `${LOGIN_PATH}?redirect=${encodeURIComponent(input.fullPath)}`
  }
  if (access === 'guest' && input.signedIn) return HOME_PATH
  return null
}
