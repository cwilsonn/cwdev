import { eq } from 'drizzle-orm'
import { permission, role, user } from '#cw/db-schema'
import { OPERATIONS } from '@cw/pkg-nuxt-layer-authz/rbac'

/** The demo domains the entity routes guard (see `authorizeFor`). */
const DOMAINS = ['projects', 'tasks'] as const

// `admin` bypasses every check (its rows are decorative), `user` is the default role, `viewer` only reads.
const ROLES = [
  { name: 'admin', description: 'Superadmin: every permission', operations: [] as readonly string[] },
  { name: 'user', description: 'Reads and edits the demo domains', operations: ['view', 'create', 'edit'] },
  { name: 'viewer', description: 'Reads the demo domains', operations: ['view'] },
] as const

// Development accounts, one per role. Never created in production.
export const DEV_PASSWORD = 'password123'
const DEV_USERS = [
  { name: 'Ada Admin', email: 'admin@example.com', role: 'admin' },
  { name: 'Uma User', email: 'user@example.com', role: 'user' },
  { name: 'Vic Viewer', email: 'viewer@example.com', role: 'viewer' },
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

/** The development accounts (never in production; the first production admin is a P4.3 concern). Safe to run again. */
export async function seedDevAccounts() {
  for (const u of DEV_USERS) {
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, u.email)).limit(1)
    if (!existing) await auth.api.signUpEmail({ body: { name: u.name, email: u.email, password: DEV_PASSWORD } })
    await db.update(user).set({ role: u.role, emailVerified: true }).where(eq(user.email, u.email))
  }
}
