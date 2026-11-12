import { z } from 'zod'
import type { AdminRole } from '../../../../shared/types/admin'

const body = z.object({ description: z.string().trim().max(500).nullable().optional(), permissions: z.array(z.string()).max(1000).optional() })

/** Change a role's description and/or replace its permissions (`entity:action` strings). Admin only; the name never changes. */
export default defineEventHandler(async (event): Promise<AdminRole> => {
  requireSuperadmin(event)
  const updated = await updateRole(getRouterParam(event, 'id')!, await readValidatedBody(event, body.parse))
  return { ...updated, holders: await countUsersWithRole(updated.name) }
})
