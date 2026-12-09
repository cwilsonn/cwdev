import { z } from 'zod'

const body = z.object({ name: z.string().trim().min(1), description: z.string().trim().max(500).optional() })

/** Create a role (no permissions yet). Editing roles is for the admin alone: a role editor could otherwise grant itself anything. */
export default defineEventHandler(async (event) => {
  requireSuperadmin(event)
  const created = await createRole(await readValidatedBody(event, body.parse))
  setResponseStatus(event, 201)
  return { ...created, holders: 0 }
})
