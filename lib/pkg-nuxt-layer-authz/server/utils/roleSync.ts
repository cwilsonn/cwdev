import { inArray } from 'drizzle-orm'
import { permission, role } from '#cw/db-schema'
import { planRoleSync, validateRolesConfig } from '../../src/roleSync'

const state: { ready: Promise<void> } = { ready: Promise.resolve() }

/** Resolves when the configured roles are in the database. Request handlers wait on it, so none is denied by a half-seeded start. */
export const rolesReady = () => state.ready

/**
 * Write what the config (`runtimeConfig.authz.roles`) says into the role tables once the schema is ready: add-only
 * (see `planRoleSync`). A config of the wrong shape throws here, at startup. A database error is logged and does not
 * stop the server (requests would otherwise hang); roles stay as they were.
 */
export function startRoleSync(rawConfig: unknown) {
  const config = validateRolesConfig(rawConfig)
  state.ready = dbReady.then(() => syncRoles(config)).catch((error) => {
    console.error('[authz] could not sync the configured roles; run `pnpm db:generate` if the tables are new', error)
  })
}

async function syncRoles(config: ReturnType<typeof validateRolesConfig>) {
  await db.transaction(async (tx) => {
    const roles = await tx.select({ id: role.id, name: role.name }).from(role)
    const permissions = roles.length
      ? await tx.select({ roleId: permission.roleId, domain: permission.domain, operation: permission.operation }).from(permission).where(inArray(permission.roleId, roles.map(r => r.id)))
      : []
    const plan = planRoleSync(config, { roles, permissions })

    const idByName = new Map(roles.map(r => [r.name, r.id]))
    if (plan.rolesToCreate.length) {
      const created = await tx.insert(role).values(plan.rolesToCreate).onConflictDoNothing({ target: role.name }).returning({ id: role.id, name: role.name })
      for (const r of created) idByName.set(r.name, r.id)
    }
    const rows = plan.permissionsToAdd.flatMap((p) => {
      const roleId = idByName.get(p.roleName)
      return roleId ? [{ roleId, domain: p.domain, operation: p.operation }] : []
    })
    if (rows.length) await tx.insert(permission).values(rows).onConflictDoNothing()
    if (plan.rolesToCreate.length || rows.length) console.info(`[authz] roles synced: ${plan.rolesToCreate.length} created, ${rows.length} permissions added`)
  })
}
