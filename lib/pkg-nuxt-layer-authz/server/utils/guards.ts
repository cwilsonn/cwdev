import type { H3Event } from 'h3'
import { decideAccess, effectiveRoleName, entityOperationPermission, type Domain, type Operation } from '../../src/rbac'

/**
 * The session contract between authn and authz: the authn layer sets `event.context.auth` for a signed-in
 * request; authz only reads it. Any other source of identity can fill the same shape.
 */
export interface AuthContext {
  user: { id: string, role?: string | null }
}

declare module 'h3' {
  interface H3EventContext {
    auth?: AuthContext | null
  }
}

/** The signed-in user, or a 401. */
export function requireSessionUser(event: H3Event): AuthContext['user'] {
  const user = event.context.auth?.user
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  return user
}

/** Role name of the signed-in user (`DEFAULT_ROLE` when none is assigned), or a 401. */
export function requireRoleName(event: H3Event): string {
  return effectiveRoleName(requireSessionUser(event).role)
}

/**
 * Require that the signed-in user's role grants `operation` on `domain`: 401 when nobody is signed in, 403
 * when the role lacks it. Returns the user so handlers can chain on it.
 */
export async function requirePermission(event: H3Event, domain: Domain, operation: Operation | (string & {})) {
  const user = event.context.auth?.user
  const decision = await decideAccess(user, domain, operation, findRoleWithPermissions)
  if (!decision.allowed) throw createError({ statusCode: decision.status, statusMessage: decision.message })
  return user!
}

/**
 * `authorize` for a `defineEntity` (db layer): `authorize: entityPermission('projects')` guards all five handlers,
 * list and get need `projects:view`, create `projects:create`, update `projects:edit`, delete `projects:delete`.
 * An operation it does not know is denied. This lives here, not in the db layer, which cannot depend on authz.
 */
export function entityPermission(domain: Domain) {
  return async (event: H3Event, entityOperation: string) => {
    const operation = entityOperationPermission(entityOperation)
    if (!operation) throw createError({ statusCode: 403, statusMessage: `Forbidden: unknown operation ${entityOperation}` })
    await requirePermission(event, domain, operation)
  }
}
