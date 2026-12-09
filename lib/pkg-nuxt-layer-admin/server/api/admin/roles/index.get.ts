import type { AdminRole } from '../../../../shared/types/admin'

/** Every role with its permissions and how many accounts hold it. */
export default defineEventHandler(async (event): Promise<AdminRole[]> => {
  await requirePermission(event, 'roles:view')
  const roles = await listRolesWithPermissions()
  return Promise.all(roles.map(async r => ({ ...r, holders: await countUsersWithRole(r.name) })))
})
