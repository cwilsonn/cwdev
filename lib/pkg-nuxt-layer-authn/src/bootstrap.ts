import { SUPERADMIN_ROLE } from './roles'

/**
 * The first admin. Nobody can promote the first admin from inside the application, so it is done by whoever runs
 * the server: a Nitro task (`auth:grant-admin`, development) or `runtimeConfig.authn.bootstrapAdmins` (every
 * environment, e.g. `NUXT_AUTHN_BOOTSTRAP_ADMINS=you@example.com` on a host). Both end in `decideGrant`.
 */

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/

/** Emails from a comma, semicolon or whitespace separated string (what an environment variable gives) or a list; lowercased, deduped. */
export function parseAdminEmails(raw: unknown): { emails: string[], invalid: string[] } {
  const parts = Array.isArray(raw) ? raw.map(String) : typeof raw === 'string' ? raw.split(/[\s,;]+/) : []
  const emails: string[] = []
  const invalid: string[] = []
  for (const part of parts.map(p => p.trim().toLowerCase()).filter(Boolean)) {
    if (!EMAIL.test(part)) invalid.push(part)
    else if (!emails.includes(part)) emails.push(part)
  }
  return { emails, invalid }
}

export interface GrantOptions {
  /** No account with that email yet: make one (email marked verified, a random password nobody knows, a reset link emailed so its owner sets their own). */
  create: boolean
  /** Promote an existing account only when its email is verified. The boot trigger sets it: anyone may have registered that address first on an open sign-up. */
  requireVerified: boolean
}

export type GrantDecision = 'already-admin' | 'promote' | 'skip-unverified' | 'create' | 'not-found'

export function decideGrant(existing: { role: string | null, emailVerified: boolean } | undefined, options: GrantOptions): GrantDecision {
  if (!existing) return options.create ? 'create' : 'not-found'
  if (existing.role === SUPERADMIN_ROLE) return 'already-admin'
  if (options.requireVerified && !existing.emailVerified) return 'skip-unverified'
  return 'promote'
}
