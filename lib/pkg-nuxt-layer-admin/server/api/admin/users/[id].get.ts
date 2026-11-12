export default defineEventHandler(async (event) => {
  await requirePermission(event, 'users:view')
  const found = await findManagedUser(getRouterParam(event, 'id')!)
  if (!found) throw createError({ statusCode: 404, statusMessage: 'User not found' })
  return found
})
