import type { AuthConfig } from './config'

/**
 * Page access policy, framework-free so it can be tested. `definePageMeta({ auth })` says what a page needs:
 *
 *   auth: true      a signed-in user only; a visitor goes to sign-in and comes back afterwards
 *   auth: false     everyone
 *   auth: 'guest'   signed-out visitors only; a signed-in user is sent on (the sign-in family)
 *
 * A page that says nothing is `guest` under `/auth/` (except the password-reset page, which must open for
 * a signed-in user following an emailed link), `public` when it matches `publicRoutes`, otherwise `required`
 * when `requireGlobalAuth` is on and `public` when it is off.
 */
export type PageAuth = boolean | 'guest'
export type Access = 'required' | 'guest' | 'public'

export const LOGIN_PATH = '/auth/login'
export const REGISTER_PATH = '/auth/register'
const RESET_PASSWORD_PATH = '/auth/reset-password'

const isAuthPath = (path: string) => path === '/auth' || path.startsWith('/auth/')
const trimSlash = (path: string) => (path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path)

/** `/about` matches itself; `/docs/**` matches `/docs` and everything below it, not `/documents`. */
export function matchesRoute(path: string, patterns: readonly string[]): boolean {
  const p = trimSlash(path)
  return patterns.some((pattern) => {
    if (pattern.endsWith('/**')) {
      const base = trimSlash(pattern.slice(0, -3)) || '/'
      return base === '/' || p === base || p.startsWith(`${base}/`)
    }
    return p === trimSlash(pattern)
  })
}

export function accessFor(path: string, meta: unknown, config: Pick<AuthConfig, 'requireGlobalAuth' | 'publicRoutes'>): Access {
  if (meta === true) return 'required'
  if (meta === false) return 'public'
  if (meta === 'guest') return 'guest'
  if (trimSlash(path) === RESET_PASSWORD_PATH) return 'public'
  if (isAuthPath(path)) return 'guest'
  if (matchesRoute(path, config.publicRoutes)) return 'public'
  return config.requireGlobalAuth ? 'required' : 'public'
}

/**
 * A same-origin path to go to after signing in; anything else falls back. Absolute URLs, `//host`, control
 * characters (browsers read `/\t/evil` as `//evil`) and the auth pages themselves (a `?redirect=/auth/login`
 * would land on a guest page and bounce) are rejected.
 */
export function safeRedirect(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f]/.test(value)) return fallback
  if (isAuthPath(value.split(/[?#]/)[0]!)) return fallback
  return value
}

export interface RouteInput {
  path: string
  fullPath: string
  /** `definePageMeta({ auth })` of the matched page. */
  meta?: unknown
  /** The `?redirect=` query value, if any. */
  redirect?: unknown
  signedIn: boolean
  config: Pick<AuthConfig, 'requireGlobalAuth' | 'publicRoutes' | 'homePath' | 'signUp'>
}

/** The path to redirect to, or null to let the navigation proceed. */
export function redirectFor(input: RouteInput): string | null {
  const { path, fullPath, signedIn, config } = input
  if (trimSlash(path) === REGISTER_PATH && !config.signUp) return LOGIN_PATH
  const access = accessFor(path, input.meta, config)
  if (access === 'required' && !signedIn) {
    return fullPath === config.homePath ? LOGIN_PATH : `${LOGIN_PATH}?redirect=${encodeURIComponent(fullPath)}`
  }
  if (access === 'guest' && signedIn) return safeRedirect(input.redirect, config.homePath)
  return null
}

/** The query that carries a validated `redirect` from one auth page to the next; undefined when there is none. */
export function carryRedirect(value: unknown): { redirect: string } | undefined {
  const target = safeRedirect(value, '')
  return target ? { redirect: target } : undefined
}
