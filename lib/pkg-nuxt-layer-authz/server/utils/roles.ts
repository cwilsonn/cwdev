import { asc, eq } from 'drizzle-orm'
import { permission, role } from '#cw/db-schema'
import { validateActionCatalog, type ActionCatalog } from '../../src/catalog'
import type { RoleWithPermissions } from '../../src/rbac'
import { checkRoleCreate, checkRoleDelete, planRolePermissions, type RoleRefusal } from '../../src/roleRules'

/**
 * Roles as data: the only code that reads or writes the `role` and `permission` tables. Other layers (the admin
 * layer) call these functions, never the tables. They do not check who is asking: the caller's route does that
 * (`requireSuperadmin`, `requirePermission`). A refusal is thrown as an HTTP error with the rule's status.
 */

const refuse = (refusal: RoleRefusal) => createError({ statusCode: refusal.status, statusMessage: refusal.message })

async function attachPermissions(rows: (typeof role.$inferSelect)[]): Promise<RoleWithPermissions[]> {
  const pairs = rows.length ? await db.select({ roleId: permission.roleId, entity: permission.entity, action: permission.action }).from(permission) : []
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    description: r.description,
    permissions: pairs.filter(p => p.roleId === r.id).map(({ entity, action }) => ({ entity, action })),
  }))
}

/** Load a role and its permissions by role name; null when no such role exists. */
export async function findRoleWithPermissions(name: string): Promise<RoleWithPermissions | null> {
  await rolesReady()
  const [row] = await db.select().from(role).where(eq(role.name, name)).limit(1)
  if (!row) return null
  const permissions = await db.select({ entity: permission.entity, action: permission.action })
    .from(permission).where(eq(permission.roleId, row.id))
  return { id: row.id, name: row.name, description: row.description, permissions }
}

/** Load a role and its permissions by id; null when no such role exists. */
export async function findRoleById(id: string): Promise<RoleWithPermissions | null> {
  await rolesReady()
  // `id` is a uuid column: anything else is simply not found, not a database error.
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const [row] = await db.select().from(role).where(eq(role.id, id)).limit(1)
  return row ? (await attachPermissions([row]))[0]! : null
}

/** Every role with its permissions, by name. The full matrix: only for a route that guards it. */
export async function listRolesWithPermissions(): Promise<RoleWithPermissions[]> {
  await rolesReady()
  return attachPermissions(await db.select().from(role).orderBy(asc(role.name)))
}

/** Does a role with this name exist? (A user's role is a plain name, so assigning one checks this first.) */
export async function roleExists(name: string): Promise<boolean> {
  await rolesReady()
  const [row] = await db.select({ id: role.id }).from(role).where(eq(role.name, name)).limit(1)
  return !!row
}

let catalog: ActionCatalog | undefined
/** The declared custom actions (`runtimeConfig.authz.actions`), validated once. Empty = not declared. */
export function actionCatalog(): ActionCatalog {
  catalog ??= validateActionCatalog(useRuntimeConfig().authz?.actions)
  return catalog
}

export async function createRole(input: { name: string, description?: string | null }): Promise<RoleWithPermissions> {
  await rolesReady()
  const name = input.name.trim()
  const existing = await db.select({ name: role.name }).from(role)
  const refusal = checkRoleCreate(name, existing.map(r => r.name))
  if (refusal) throw refuse(refusal)
  // The unique name settles a race with a concurrent create.
  const [row] = await db.insert(role).values({ name, description: input.description?.trim() || null }).onConflictDoNothing({ target: role.name }).returning()
  if (!row) throw refuse({ status: 409, message: `A role named "${name}" already exists` })
  return { id: row.id, name: row.name, description: row.description, permissions: [] }
}

/** Change a role's description and/or replace its permissions (`entity:action` strings). The name never changes: users hold it. */
export async function updateRole(id: string, input: { description?: string | null, permissions?: readonly unknown[] }): Promise<RoleWithPermissions> {
  const current = await findRoleById(id)
  if (!current) throw refuse({ status: 404, message: 'Role not found' })
  let pairs = current.permissions
  if (input.permissions) {
    const plan = planRolePermissions(current, input.permissions, actionCatalog())
    if ('refusal' in plan) throw refuse(plan.refusal)
    pairs = plan.permissions
  }
  await db.transaction(async (tx) => {
    const set: Partial<typeof role.$inferInsert> = { updatedAt: new Date() }
    if (input.description !== undefined) set.description = input.description?.trim() || null
    await tx.update(role).set(set).where(eq(role.id, id))
    if (input.permissions) {
      await tx.delete(permission).where(eq(permission.roleId, id))
      if (pairs.length) await tx.insert(permission).values(pairs.map(p => ({ roleId: id, entity: p.entity, action: p.action })))
    }
  })
  return (await findRoleById(id))!
}

/**
 * Delete a role. `countHolders(name)` says how many users hold it (the user table belongs to the authn layer, so
 * the caller supplies the count); a role still held is refused, as are the superadmin and default roles.
 */
export async function deleteRole(id: string, countHolders: (name: string) => Promise<number>): Promise<void> {
  const current = await findRoleById(id)
  const refusal = checkRoleDelete(current, current ? await countHolders(current.name) : 0)
  if (refusal) throw refuse(refusal)
  await db.delete(role).where(eq(role.id, id))
}
