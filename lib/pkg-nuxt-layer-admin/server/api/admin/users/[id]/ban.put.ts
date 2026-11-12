import { z } from 'zod'

const body = z.object({ banned: z.boolean(), reason: z.string().trim().max(500).optional() })

/** Ban (ends the account's sessions) or unban an account. */
export default defineEventHandler(async (event) => {
  const actor = await requirePermission(event, 'users:edit')
  const { banned, reason } = await readValidatedBody(event, body.parse)
  const id = getRouterParam(event, 'id')!
  return banned ? banManagedUser(actor, id, reason) : unbanManagedUser(actor, id)
})
