import { eq } from 'drizzle-orm'
import { permission, role } from '#cw/db-schema'
import type { RoleWithPermissions } from '../../src/rbac'

/** Load a role and its permissions by role name; null when no such role exists. */
export async function findRoleWithPermissions(name: string): Promise<RoleWithPermissions | null> {
  await rolesReady()
  const [row] = await db.select().from(role).where(eq(role.name, name)).limit(1)
  if (!row) return null
  const permissions = await db.select({ domain: permission.domain, operation: permission.operation })
    .from(permission).where(eq(permission.roleId, row.id))
  return { id: row.id, name: row.name, description: row.description, permissions }
}
