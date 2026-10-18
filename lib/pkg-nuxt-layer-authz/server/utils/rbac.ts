import { eq } from 'drizzle-orm'
import { permission, role } from '#cw/db-schema'
import type { RoleWithPermissions } from '../../src/rbac'

/** Load a role and its permissions by name; null when the role does not exist. */
export async function getRoleByName(name: string): Promise<RoleWithPermissions | null> {
  const [row] = await db.select().from(role).where(eq(role.name, name)).limit(1)
  if (!row) return null
  const permissions = await db.select({ domain: permission.domain, operation: permission.operation })
    .from(permission).where(eq(permission.roleId, row.id))
  return { id: row.id, name: row.name, description: row.description, permissions }
}
