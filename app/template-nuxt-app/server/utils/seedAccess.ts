import { eq } from 'drizzle-orm'
import { permission, role, user } from '#cw/db-schema'
import { OPERATIONS } from '@cw/pkg-nuxt-layer-authz/rbac'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '#shared/demoAccounts'

/** The demo domains the entity routes guard (see `authorizeFor`). */
const DOMAINS = ['projects', 'tasks'] as const

// `admin` bypasses every check (its rows are decorative), `user` is the default role, `viewer` only reads.
const ROLES = [
  { name: 'admin', description: 'Superadmin: every permission', operations: [] as readonly string[] },
  { name: 'user', description: 'Reads and edits the demo domains', operations: ['view', 'create', 'edit'] },
  { name: 'viewer', description: 'Reads the demo domains', operations: ['view'] },
] as const

/** Roles and their permissions, in every environment: without them every signed-in user is denied. Safe to run again. */
export async function seedRoles() {
  for (const r of ROLES) {
    await db.insert(role).values({ name: r.name, description: r.description }).onConflictDoNothing({ target: role.name })
    const [row] = await db.select().from(role).where(eq(role.name, r.name)).limit(1)
    const rows = DOMAINS.flatMap(domain => r.operations.filter(op => (OPERATIONS as readonly string[]).includes(op)).map(operation => ({ roleId: row!.id, domain, operation })))
    if (rows.length) await db.insert(permission).values(rows).onConflictDoNothing()
  }
}

/**
 * The demo accounts (`shared/demoAccounts.ts`), created straight through better-auth's internal adapter so it
 * works whether or not public sign-up is enabled. Safe to run again; the first production admin is a P4.3 concern.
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
