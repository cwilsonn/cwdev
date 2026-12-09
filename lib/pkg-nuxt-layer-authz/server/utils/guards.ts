import type { H3Event } from 'h3'
import { decideAccess, effectiveRoleName, entityOperationAction, isSuperadminRole, permissionKey, type EntityName, type PermissionName } from '../../src/rbac'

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
 * Require the superadmin: 401 when nobody is signed in, 403 for anyone else. For what no permission may grant,
 * because granting it would let a role escalate itself: editing roles, granting or revoking `admin`.
 */
export function requireSuperadmin(event: H3Event): AuthContext['user'] {
  const user = requireSessionUser(event)
  if (!isSuperadminRole(effectiveRoleName(user.role))) throw createError({ statusCode: 403, statusMessage: 'Forbidden: only an admin may do this' })
  return user
}

/**
 * Require that the signed-in user's role grants `permission` (`entity:action`, e.g. `projects:edit`): 401 when
 * nobody is signed in, 403 when the role lacks it or the permission is malformed. Returns the user so handlers
 * can chain on it.
 */
export async function requirePermission(event: H3Event, permission: PermissionName) {
  const user = event.context.auth?.user
  const decision = await decideAccess(user, permission, findRoleWithPermissions)
  if (!decision.allowed) throw createError({ statusCode: decision.status, statusMessage: decision.message })
  return user!
}

/**
 * `authorize` for a `defineEntity` (db layer): `authorize: entityPermission('projects')` guards all five handlers,
 * and each one checks its own permission: list and get need `projects:view`, create `projects:create`, update
 * `projects:edit`, delete `projects:delete`. `overrides` replaces the permission of one operation, for a custom
 * action declared in `PermissionCatalog`: `entityPermission('projects', { delete: 'projects:archive' })`. An operation it does not know is denied.
 * This lives here, not in the db layer, which cannot depend on authz.
 */
export function entityPermission(entity: EntityName, overrides: Partial<Record<'list' | 'get' | 'create' | 'update' | 'delete', PermissionName>> = {}) {
  return async (event: H3Event, entityOperation: string) => {
    const action = entityOperationAction(entityOperation)
    if (!action) throw createError({ statusCode: 403, statusMessage: `Forbidden: unknown operation ${entityOperation}` })
    await requirePermission(event, Object.hasOwn(overrides, entityOperation) ? overrides[entityOperation as keyof typeof overrides]! : permissionKey(entity, action) as PermissionName)
  }
}
