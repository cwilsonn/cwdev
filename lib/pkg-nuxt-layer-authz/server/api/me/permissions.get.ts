import { SUPERADMIN_ROLE, type ResolvedPermissions } from '../../../src/rbac'

/**
 * The CURRENT user's role and permissions, resolved on the server. The browser never receives the roles
 * matrix, only its own slice; `isSuperadmin` lets the client short-circuit without knowing the bypass rule.
 */
export default defineEventHandler(async (event): Promise<ResolvedPermissions> => {
  const roleName = requireRoleName(event)
  const found = await getRoleByName(roleName)
  return { role: roleName, isSuperadmin: roleName === SUPERADMIN_ROLE, permissions: found?.permissions ?? [] }
})
