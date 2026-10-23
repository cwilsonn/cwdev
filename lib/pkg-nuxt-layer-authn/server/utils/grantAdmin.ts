import { randomBytes } from 'node:crypto'
import { count, eq } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { user } from '#cw/db-schema'
import { decideGrant, type GrantDecision, type GrantOptions } from '../../src/bootstrap'
import { resolveAuthConfig } from '../../src/config'
import { SUPERADMIN_ROLE } from '../../src/roles'

export interface GrantAdminResult {
  /** What happened: `promoted`, `created` (account made, reset link requested), or why not. */
  outcome: 'promoted' | 'created' | Exclude<GrantDecision, 'promote' | 'create'>
  email: string
  userId?: string
  /** For a created account: `requested`, or `no-base-url` when `BETTER_AUTH_URL` is not set (outside a request better-auth cannot build an absolute link, so none was sent; the owner uses "Forgot password"). */
  resetLink?: 'requested' | 'no-base-url'
}

/** Is there at least one superadmin? The boot trigger only acts while there is none. */
export async function adminExists(): Promise<boolean> {
  const [row] = await db.select({ n: count() }).from(user).where(eq(user.role, SUPERADMIN_ROLE))
  return (row?.n ?? 0) > 0
}

/**
 * Make `email` a superadmin (see `src/bootstrap.ts` for the options). Idempotent. Emails are stored lowercase.
 *
 * A created account has a random password hashed with `hashPassword`, not `ctx.password.hash`: the breach check
 * wraps the latter and it throws outside a request. Its owner sets a password through the emailed reset link, so
 * whoever controls that mailbox, not whoever registers first, ends up with the account. The link needs
 * `BETTER_AUTH_URL`: without a base URL better-auth builds a relative, unusable one, so none is requested.
 */
export async function grantAdmin(input: { email: string, name?: string } & GrantOptions): Promise<GrantAdminResult> {
  const email = input.email.trim().toLowerCase()
  const [existing] = await db.select({ id: user.id, role: user.role, emailVerified: user.emailVerified }).from(user).where(eq(user.email, email)).limit(1)
  const decision = decideGrant(existing, input)

  if (decision === 'promote') {
    await db.update(user).set({ role: SUPERADMIN_ROLE }).where(eq(user.id, existing!.id))
    return { outcome: 'promoted', email, userId: existing!.id }
  }
  if (decision === 'create') {
    const ctx = await auth.$context
    const created = await ctx.internalAdapter.createUser({ name: input.name?.trim() || email.split('@')[0]!, email, emailVerified: true, role: SUPERADMIN_ROLE } as never, { method: 'admin' })
    await ctx.internalAdapter.linkAccount({ userId: created.id, providerId: 'credential', accountId: created.id, password: await hashPassword(randomBytes(32).toString('base64url')) })
    if (!ctx.baseURL) return { outcome: 'created', email, userId: created.id, resetLink: 'no-base-url' }
    await auth.api.requestPasswordReset({ body: { email, redirectTo: resolveAuthConfig(useRuntimeConfig().public.auth).routes.resetPassword } })
    return { outcome: 'created', email, userId: created.id, resetLink: 'requested' }
  }
  return { outcome: decision, email, userId: existing?.id }
}
