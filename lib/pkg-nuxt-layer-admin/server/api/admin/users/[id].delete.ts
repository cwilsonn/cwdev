/** Delete an account (not your own, not the last admin; an admin's needs an admin). */
export default defineEventHandler(async (event) => {
  const actor = await requirePermission(event, 'users:delete')
  await deleteManagedUser(actor, getRouterParam(event, 'id')!)
  setResponseStatus(event, 204)
  return null
})
