import { and, eq } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { account, user } from '#cw/db-schema'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '#shared/demoAccounts'

/**
 * The demo accounts (`shared/demoAccounts.ts`), created straight through better-auth's internal adapter so it
 * works whether or not public sign-up is enabled. Safe to run again: an account that already exists is
 * brought back to the current demo password (the password is public, and it changes with the password policy).
 * The password is hashed with `hashPassword`, not `ctx.password.hash`: the breach check wraps the latter and it
 * throws outside a request. The roles they hold come from `runtimeConfig.authz.initialRoles` (nuxt.config.ts); the
 * first production admin is a P4.3 concern.
 */
export async function seedDemoAccounts() {
  const ctx = await auth.$context
  const password = await hashPassword(DEMO_PASSWORD)
  for (const u of DEMO_ACCOUNTS) {
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, u.email)).limit(1)
    if (!existing) {
      const created = await ctx.internalAdapter.createUser({ name: u.name, email: u.email, emailVerified: true, role: u.role } as never, { method: 'admin' })
      await ctx.internalAdapter.linkAccount({ userId: created.id, providerId: 'credential', accountId: created.id, password })
    }
    else {
      await db.update(account).set({ password }).where(and(eq(account.userId, existing.id), eq(account.providerId, 'credential')))
    }
    await db.update(user).set({ role: u.role, emailVerified: true }).where(eq(user.email, u.email))
  }
}
