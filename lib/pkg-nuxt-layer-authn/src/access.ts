import { AUTH_DEFAULTS, type AuthConfig, type AuthRoutes } from './config'

/**
 * Page access policy, framework-free so it can be tested. `definePageMeta({ auth })` says what a page needs:
 *
 *   auth: true      a signed-in user only; a visitor goes to sign-in and comes back afterwards
 *   auth: false     everyone
 *   auth: 'guest'   signed-out visitors only; a signed-in user is sent on (the sign-in family)
 *
 * A page that says nothing is `guest` when it is the sign-in, register or forgot-password page (the configured
 * `routes`; the password-reset page is `public`, it must open for a signed-in user following an emailed link),
 * `public` when it matches `publicRoutes`, otherwise `required` when `requireGlobalAuth` is on and `public` when off.
 */
export type PageAuth = boolean | 'guest'
export type Access = 'required' | 'guest' | 'public'

const trimSlash = (path: string) => (path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path)
const is = (path: string, route: string | false) => route !== false && trimSlash(path) === trimSlash(route)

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

type AccessConfig = Pick<AuthConfig, 'requireGlobalAuth' | 'publicRoutes' | 'routes'>

export function accessFor(path: string, meta: unknown, config: AccessConfig): Access {
  if (meta === true) return 'required'
  if (meta === false) return 'public'
  if (meta === 'guest') return 'guest'
  const { routes } = config
  if (is(path, routes.resetPassword)) return 'public'
  if (is(path, routes.login) || is(path, routes.register) || is(path, routes.forgotPassword)) return 'guest'
  if (matchesRoute(path, config.publicRoutes)) return 'public'
  return config.requireGlobalAuth ? 'required' : 'public'
}

/**
 * A same-origin path to go to after signing in; anything else falls back. Absolute URLs, `//host`, control
 * characters (browsers read `/\t/evil` as `//evil`) and the auth pages themselves (a `?redirect=` to the sign-in
 * page would land on a guest page and bounce) are rejected.
 */
export function safeRedirect(value: unknown, fallback = '/', routes: AuthRoutes = AUTH_DEFAULTS.routes): string {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f]/.test(value)) return fallback
  const path = value.split(/[?#]/)[0]!
  if (is(path, routes.login) || is(path, routes.register) || is(path, routes.forgotPassword) || is(path, routes.resetPassword)) return fallback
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
  config: AccessConfig & Pick<AuthConfig, 'homePath' | 'signUp'>
}

/** The path to redirect to, or null to let the navigation proceed. */
export function redirectFor(input: RouteInput): string | null {
  const { path, fullPath, signedIn, config } = input
  if (is(path, config.routes.register) && !config.signUp) return config.routes.login
  const access = accessFor(path, input.meta, config)
  if (access === 'required' && !signedIn) {
    return fullPath === config.homePath ? config.routes.login : `${config.routes.login}?redirect=${encodeURIComponent(fullPath)}`
  }
  if (access === 'guest' && signedIn) return safeRedirect(input.redirect, config.homePath, config.routes)
  return null
}

/** The query that carries a validated `redirect` from one auth page to the next; undefined when there is none. */
export function carryRedirect(value: unknown, routes?: AuthRoutes): { redirect: string } | undefined {
  const target = safeRedirect(value, '', routes)
  return target ? { redirect: target } : undefined
}
