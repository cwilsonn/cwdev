import { eq } from 'drizzle-orm'
import { user } from '#cw/db-schema'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '#shared/demoAccounts'

/**
 * The demo accounts (`shared/demoAccounts.ts`), created straight through better-auth's internal adapter so it
 * works whether or not public sign-up is enabled. Safe to run again. The roles they hold come from
 * `runtimeConfig.authz.roles` (nuxt.config.ts); the first production admin is a P4.3 concern.
 */
export async function seedDemoAccounts() {
  const ctx = await auth.$context
  const password = await ctx.password.hash(DEMO_PASSWORD)
  for (const u of DEMO_ACCOUNTS) {
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, u.email)).limit(1)
    if (!existing) {
      const created = await ctx.internalAdapter.createUser({ name: u.name, email: u.email, emailVerified: true, role: u.role } as never, { method: 'admin' })
      await ctx.internalAdapter.linkAccount({ userId: created.id, providerId: 'credential', accountId: created.id, password })
    }
    await db.update(user).set({ role: u.role, emailVerified: true }).where(eq(user.email, u.email))
  }
}
