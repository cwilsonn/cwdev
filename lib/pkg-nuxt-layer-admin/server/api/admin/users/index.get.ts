/** One page of accounts on the list contract (`?keyword=&page=&orderBy[createdAt]=desc&filter[role][]=admin`). */
export default defineEventHandler(async (event) => {
  await requirePermission(event, 'users:view')
  return listManagedUsers(getRequestURL(event).search)
})
