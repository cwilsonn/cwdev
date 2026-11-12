import { z } from 'zod'

const body = z.object({ email: z.email(), name: z.string().trim().max(120).optional(), role: z.string().min(1) })

/** Create an account and email its owner a reset link. `admin` as the role needs an admin. */
export default defineEventHandler(async (event) => {
  const actor = await requirePermission(event, 'users:create')
  const input = await readValidatedBody(event, body.parse)
  const created = await createManagedUser(actor, input, roleExists)
  setResponseStatus(event, 201)
  return created
})
