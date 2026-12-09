import { SUPERADMIN_ROLE } from '@cwdev/pkg-nuxt-layer-authz/rbac'

/**
 * Role names the caller may give an account: every role for an admin, every role but `admin` otherwise. Names only,
 * so a user manager without `roles:view` can pick one without seeing the permission matrix.
 */
export default defineEventHandler(async (event) => {
  const actor = await requirePermission(event, 'users:view')
  const names = (await listRolesWithPermissions()).map(r => r.name)
  return actor.role === SUPERADMIN_ROLE ? names : names.filter(n => n !== SUPERADMIN_ROLE)
})
