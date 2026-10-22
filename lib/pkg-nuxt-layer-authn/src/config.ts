/** Where the sign-in family and the profile live: the paths links, redirects and the route guard use. */
export interface AuthRoutes {
  login: string
  register: string
  forgotPassword: string
  resetPassword: string
  /** `false`: no profile at all (no page, no link in the user menu). */
  profile: string | false
}

/** Which built-in pages the layer registers at those paths. `false`: the layer adds no page there and the app brings its own. */
export interface AuthPages {
  login: boolean
  register: boolean
  forgotPassword: boolean
  resetPassword: boolean
  profile: boolean
}

/**
 * The layer's configuration surface: `runtimeConfig.public.auth` in the app's `nuxt.config.ts`, overridable
 * per environment (`NUXT_PUBLIC_AUTH_SIGN_UP=true`). It is public because the pages and route guard read it
 * in the browser too; nothing secret belongs in it. Every option has a conservative default.
 */
export interface AuthConfig {
  /** Let visitors create their own account (`/auth/register` and better-auth's sign-up endpoint). Default off: accounts come from an admin or a seed. */
  signUp: boolean
  /** Treat every page as requiring a signed-in user unless it says `auth: false` or matches `publicRoutes`. Default off: pages opt in with `auth: true`. */
  requireGlobalAuth: boolean
  /** With `requireGlobalAuth`, paths that stay open: `/about` (exact) or `/docs/**` (`/docs` and everything below). */
  publicRoutes: string[]
  /** Where a user lands after signing in when no `?redirect=` says otherwise. */
  homePath: string
  /** Shortest password accepted, on the server and in the forms. */
  passwordMinLength: number
  /** Paths of the auth pages. **Fixed at build time** (pages are registered then): set them in `nuxt.config.ts`, not through an environment variable at runtime. */
  routes: AuthRoutes
  /** Which built-in pages to register. Build time as well. */
  pages: AuthPages
}

// Arrays stay empty: Nuxt merges config arrays by concatenation, so a non-empty default here would be
// appended to, not replaced by, an app's own list.
export const AUTH_DEFAULTS: AuthConfig = Object.freeze({
  signUp: false,
  requireGlobalAuth: false,
  publicRoutes: [],
  homePath: '/',
  passwordMinLength: 8,
  routes: { login: '/auth/login', register: '/auth/register', forgotPassword: '/auth/forgot-password', resetPassword: '/auth/reset-password', profile: '/profile' },
  pages: { login: true, register: true, forgotPassword: true, resetPassword: true, profile: true },
}) as AuthConfig

const isPath = (v: unknown): v is string => typeof v === 'string' && v.startsWith('/') && !v.startsWith('//')
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The configured options over the defaults, with values of the wrong type ignored. Nested defaults are copied, never shared. */
export function resolveAuthConfig(raw: Partial<Record<keyof AuthConfig, unknown>> | null | undefined): AuthConfig {
  const r = raw ?? {}
  const d = AUTH_DEFAULTS
  const routes = isRecord(r.routes) ? r.routes : {}
  const pages = isRecord(r.pages) ? r.pages : {}
  return {
    signUp: typeof r.signUp === 'boolean' ? r.signUp : d.signUp,
    requireGlobalAuth: typeof r.requireGlobalAuth === 'boolean' ? r.requireGlobalAuth : d.requireGlobalAuth,
    publicRoutes: Array.isArray(r.publicRoutes) ? r.publicRoutes.filter((p): p is string => typeof p === 'string') : [...d.publicRoutes],
    homePath: isPath(r.homePath) ? r.homePath : d.homePath,
    passwordMinLength: typeof r.passwordMinLength === 'number' && Number.isInteger(r.passwordMinLength) && r.passwordMinLength >= 1 ? r.passwordMinLength : d.passwordMinLength,
    routes: {
      login: isPath(routes.login) ? routes.login : d.routes.login,
      register: isPath(routes.register) ? routes.register : d.routes.register,
      forgotPassword: isPath(routes.forgotPassword) ? routes.forgotPassword : d.routes.forgotPassword,
      resetPassword: isPath(routes.resetPassword) ? routes.resetPassword : d.routes.resetPassword,
      profile: routes.profile === false ? false : isPath(routes.profile) ? routes.profile : d.routes.profile,
    },
    pages: {
      login: typeof pages.login === 'boolean' ? pages.login : d.pages.login,
      register: typeof pages.register === 'boolean' ? pages.register : d.pages.register,
      forgotPassword: typeof pages.forgotPassword === 'boolean' ? pages.forgotPassword : d.pages.forgotPassword,
      resetPassword: typeof pages.resetPassword === 'boolean' ? pages.resetPassword : d.pages.resetPassword,
      profile: typeof pages.profile === 'boolean' ? pages.profile : d.pages.profile,
    },
  }
}
