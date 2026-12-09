import type { AdminRole } from '../../../../shared/types/admin'

export default defineEventHandler(async (event): Promise<AdminRole> => {
  await requirePermission(event, 'roles:view')
  const found = await findRoleById(getRouterParam(event, 'id')!)
  if (!found) throw createError({ statusCode: 404, statusMessage: 'Role not found' })
  return { ...found, holders: await countUsersWithRole(found.name) }
})
