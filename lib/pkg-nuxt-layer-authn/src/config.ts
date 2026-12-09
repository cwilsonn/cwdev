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
 * Password rules, after NIST SP 800-63B: length is the only composition rule (no uppercase/digit/symbol
 * requirements, no forced rotation), long passwords are accepted, and a password found in a breach corpus is
 * refused.
 */
export interface PasswordPolicy {
  /** Shortest password accepted, on the server and in the forms. NIST requires 15 for a password used alone (8 only as one factor of MFA, which this layer does not offer); values below 8 are ignored. */
  minLength: number
  /** Longest password accepted. NIST requires accepting at least 64; values below that are ignored. */
  maxLength: number
  /**
   * Refuse a password that appears in the Have I Been Pwned corpus (sign-up, password change and reset, and the
   * admin set-password endpoints). Only the first five characters of its SHA-1 hash leave the server. The check
   * fails closed: when the service is unreachable those endpoints answer 500, so switch it off for an air-gapped
   * deployment.
   */
  breachCheck: boolean
}

/** NIST SP 800-63B: the shortest password a verifier may require when the password is the only factor. (8 is allowed only as one factor of MFA, which this layer does not offer yet.) */
export const PASSWORD_MIN_LENGTH_FLOOR = 15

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
  passwordPolicy: PasswordPolicy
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
  passwordPolicy: { minLength: PASSWORD_MIN_LENGTH_FLOOR, maxLength: 128, breachCheck: true },
  routes: { login: '/auth/login', register: '/auth/register', forgotPassword: '/auth/forgot-password', resetPassword: '/auth/reset-password', profile: '/profile' },
  pages: { login: true, register: true, forgotPassword: true, resetPassword: true, profile: true },
}) as AuthConfig

const isPath = (v: unknown): v is string => typeof v === 'string' && v.startsWith('/') && !v.startsWith('//')
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The configured options over the defaults, with values of the wrong type ignored. Nested defaults are copied, never shared. */
export function resolveAuthConfig(raw: Partial<Record<keyof AuthConfig, unknown>> | null | undefined): AuthConfig {
  const r = raw ?? {}
  const d = AUTH_DEFAULTS
  const routes = isRecord(r.routes) ? r.routes : {}
  const pages = isRecord(r.pages) ? r.pages : {}
  const policy = isRecord(r.passwordPolicy) ? r.passwordPolicy : {}
  const minLength = isInt(policy.minLength, 8, 128) ? policy.minLength : d.passwordPolicy.minLength
  return {
    signUp: typeof r.signUp === 'boolean' ? r.signUp : d.signUp,
    requireGlobalAuth: typeof r.requireGlobalAuth === 'boolean' ? r.requireGlobalAuth : d.requireGlobalAuth,
    publicRoutes: Array.isArray(r.publicRoutes) ? r.publicRoutes.filter((p): p is string => typeof p === 'string') : [...d.publicRoutes],
    homePath: isPath(r.homePath) ? r.homePath : d.homePath,
    passwordPolicy: {
      minLength,
      maxLength: isInt(policy.maxLength, Math.max(64, minLength), 1024) ? policy.maxLength : Math.max(d.passwordPolicy.maxLength, minLength),
      breachCheck: typeof policy.breachCheck === 'boolean' ? policy.breachCheck : d.passwordPolicy.breachCheck,
    },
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

/**
 * What is wrong or weakened in the configured password policy, one sentence each, for a startup log: a value
 * below the NIST floor, the breach check switched off, or a value that was ignored (a typo would otherwise fall
 * back to the default without a word). Empty for the defaults.
 */
export function passwordPolicyWarnings(raw: Partial<Record<keyof AuthConfig, unknown>> | null | undefined): string[] {
  const given = isRecord(raw?.passwordPolicy) ? raw.passwordPolicy : {}
  const resolved = resolveAuthConfig(raw).passwordPolicy
  const out: string[] = []
  if (given.minLength !== undefined && resolved.minLength !== given.minLength) {
    out.push(`passwordPolicy.minLength ${JSON.stringify(given.minLength)} is ignored (an integer from 8 to 128 is required); using ${resolved.minLength}.`)
  }
  if (resolved.minLength < PASSWORD_MIN_LENGTH_FLOOR) {
    out.push(`passwordPolicy.minLength is ${resolved.minLength}, below the ${PASSWORD_MIN_LENGTH_FLOOR} characters NIST SP 800-63B requires for a password used on its own. 8 is only acceptable as one factor of MFA, which this layer does not offer.`)
  }
  if (given.maxLength !== undefined && resolved.maxLength !== given.maxLength) {
    out.push(`passwordPolicy.maxLength ${JSON.stringify(given.maxLength)} is ignored (an integer from 64 to 1024, at least minLength, is required); using ${resolved.maxLength}.`)
  }
  if (given.breachCheck !== undefined && typeof given.breachCheck !== 'boolean') {
    out.push(`passwordPolicy.breachCheck ${JSON.stringify(given.breachCheck)} is ignored (a boolean is required); the breach check is ${resolved.breachCheck ? 'on' : 'off'}.`)
  }
  if (!resolved.breachCheck) {
    out.push('passwordPolicy.breachCheck is off: passwords are not checked against known breaches, which NIST SP 800-63B requires.')
  }
  return out
}
