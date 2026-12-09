import { count, eq } from 'drizzle-orm'
import { user } from '#cw/db-schema'
import { decideGrant, type GrantDecision, type GrantOptions } from '../../src/bootstrap'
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
 * A created account goes through `createAccount` (managedUsers.ts): nobody knows its password and its owner sets one
 * through the emailed reset link, so whoever controls that mailbox, not whoever registers first, ends up with it.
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
    const { userId, resetLink } = await createAccount({ email, name: input.name, role: SUPERADMIN_ROLE })
    return { outcome: 'created', email, userId, resetLink }
  }
  return { outcome: decision, email, userId: existing?.id }
}
