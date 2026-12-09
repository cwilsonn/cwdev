import { isSuperadminRole, permissionKeys, type UserPermissions } from '../../../src/rbac'

/**
 * The CURRENT user's role and permissions (`entity:action` strings), resolved on the server. The browser never receives the roles
 * matrix, only its own slice; `isSuperadmin` lets it short-circuit without knowing the bypass rule, so the
 * superadmin's stored permissions are not even read.
 */
export default defineEventHandler(async (event): Promise<UserPermissions> => {
  const role = requireRoleName(event)
  const isSuperadmin = isSuperadminRole(role)
  const found = isSuperadmin ? null : await findRoleWithPermissions(role)
  return { role, isSuperadmin, permissions: permissionKeys(found?.permissions ?? []) }
})
