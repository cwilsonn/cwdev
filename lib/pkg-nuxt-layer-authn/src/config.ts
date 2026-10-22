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
}

// Arrays stay empty: Nuxt merges config arrays by concatenation, so a non-empty default here would be
// appended to, not replaced by, an app's own list.
export const AUTH_DEFAULTS: AuthConfig = Object.freeze({
  signUp: false,
  requireGlobalAuth: false,
  publicRoutes: [],
  homePath: '/',
  passwordMinLength: 8,
}) as AuthConfig

/** The configured options over the defaults, with values of the wrong type ignored. */
export function resolveAuthConfig(raw: Partial<Record<keyof AuthConfig, unknown>> | null | undefined): AuthConfig {
  const r = raw ?? {}
  return {
    signUp: typeof r.signUp === 'boolean' ? r.signUp : AUTH_DEFAULTS.signUp,
    requireGlobalAuth: typeof r.requireGlobalAuth === 'boolean' ? r.requireGlobalAuth : AUTH_DEFAULTS.requireGlobalAuth,
    publicRoutes: Array.isArray(r.publicRoutes) ? r.publicRoutes.filter((p): p is string => typeof p === 'string') : [...AUTH_DEFAULTS.publicRoutes],
    homePath: typeof r.homePath === 'string' && r.homePath.startsWith('/') && !r.homePath.startsWith('//') ? r.homePath : AUTH_DEFAULTS.homePath,
    passwordMinLength: typeof r.passwordMinLength === 'number' && Number.isInteger(r.passwordMinLength) && r.passwordMinLength >= 1 ? r.passwordMinLength : AUTH_DEFAULTS.passwordMinLength,
  }
}
