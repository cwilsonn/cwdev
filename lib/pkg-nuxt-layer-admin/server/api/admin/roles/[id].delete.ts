/** Delete a role nobody holds. `admin` and `user` cannot be deleted. Admin only. */
export default defineEventHandler(async (event) => {
  requireSuperadmin(event)
  await deleteRole(getRouterParam(event, 'id')!, countUsersWithRole)
  setResponseStatus(event, 204)
  return null
})
