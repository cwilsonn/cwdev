import { permission, role } from '#cw/db-schema'
import type { ActionCatalog } from '../../src/catalog'
import { planInitialRoles, validateInitialRoles, type InitialRole } from '../../src/initialRoles'

const state: { ready: Promise<void> } = { ready: Promise.resolve() }

/** Resolves when the first-boot seeding is over. Request handlers wait on it, so none is denied by a half-seeded start. */
export const rolesReady = () => state.ready

/**
 * Seed `runtimeConfig.authz.initialRoles` once the schema is ready, **only into an empty `role` table**. After that
 * the roles are data: nothing here reads the config again, so a role added to the config later does nothing, and a
 * role deleted in the database stays deleted. A config of the wrong shape throws here, at startup. A database error
 * is logged and does not stop the server (requests would otherwise hang).
 */
export function seedInitialRoles(rawConfig: unknown, catalog: ActionCatalog = {}) {
  const roles = planInitialRoles(validateInitialRoles(rawConfig, catalog))
  state.ready = dbReady.then(() => seed(roles)).catch((error) => {
    console.error('[authz] could not seed the initial roles; run `pnpm db:generate` if the tables are new', error)
  })
}

async function seed(roles: InitialRole[]) {
  await db.transaction(async (tx) => {
    const [existing] = await tx.select({ id: role.id }).from(role).limit(1)
    if (existing) return
    // Two instances booting together both see an empty table: the unique role name makes the second insert a no-op.
    const created = await tx.insert(role).values(roles.map(r => ({ name: r.name, description: r.description }))).onConflictDoNothing({ target: role.name }).returning({ id: role.id, name: role.name })
    const idByName = new Map(created.map(r => [r.name, r.id]))
    const rows = roles.flatMap(r => (idByName.has(r.name) ? r.permissions.map(p => ({ roleId: idByName.get(r.name)!, entity: p.entity, action: p.action })) : []))
    if (rows.length) await tx.insert(permission).values(rows).onConflictDoNothing()
    console.info(`[authz] first boot: seeded ${created.length} roles and ${rows.length} permissions`)
  })
}
