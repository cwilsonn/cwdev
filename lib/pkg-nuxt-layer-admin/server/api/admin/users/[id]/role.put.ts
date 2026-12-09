import { z } from 'zod'

const body = z.object({ role: z.string().min(1) })

/** Give an account another role. Granting or revoking `admin` needs an admin; nobody changes their own role here. */
export default defineEventHandler(async (event) => {
  const actor = await requirePermission(event, 'users:edit')
  const { role } = await readValidatedBody(event, body.parse)
  return setManagedUserRole(actor, getRouterParam(event, 'id')!, role, roleExists)
})
