/**
 * RBAC: single source of truth, framework-free.
 *
 * The client resolver (`usePermissions`), the server guards (`requirePermission`) and seed scripts all import
 * this file, so the permission model cannot drift between them.
 *
 * Model: a role has many permissions; a permission is a (domain, operation) tuple. A user carries one role
 * name, which maps to a role by name. `SUPERADMIN_ROLE` bypasses every check (its stored permissions are
 * decorative). Domains are data: any string works, `SYSTEM_DOMAINS` only lists the ones the layers ship.
 */

/** Domains the cw layers themselves guard. Apps add their own strings. */
export const SYSTEM_DOMAINS = ['users', 'roles'] as const
export type SystemDomain = (typeof SYSTEM_DOMAINS)[number]
export type Domain = SystemDomain | (string & {})

export const OPERATIONS = ['view', 'create', 'edit', 'delete'] as const
export type Operation = (typeof OPERATIONS)[number]

/** Role that bypasses every permission check. */
export const SUPERADMIN_ROLE = 'admin'
/** Role a user has when none is assigned. */
export const DEFAULT_ROLE = 'user'

export interface PermissionTuple {
  domain: string
  operation: string
}

export interface RoleWithPermissions {
  id: string
  name: string
  description: string | null
  permissions: PermissionTuple[]
}

/** What the browser knows about the current user: its own role only, never the roles matrix. */
export interface ResolvedPermissions {
  role: string
  isSuperadmin: boolean
  permissions: PermissionTuple[]
}

/** The resolved permissions of a user nobody is signed in as. Grants nothing. */
export const NO_PERMISSIONS: ResolvedPermissions = Object.freeze({ role: DEFAULT_ROLE, isSuperadmin: false, permissions: [] })

/** Does `role` grant `operation` on `domain`? Superadmin short-circuits; otherwise an exact match is required. */
export function roleHasPermission(role: RoleWithPermissions | null | undefined, domain: string, operation: string): boolean {
  if (!role) return false
  if (role.name === SUPERADMIN_ROLE) return true
  return role.permissions.some(p => p.domain === domain && p.operation === operation)
}

/** Same decision as `roleHasPermission`, from the resolved shape the client holds. */
export function resolvedHasPermission(resolved: ResolvedPermissions | null | undefined, domain: string, operation: string): boolean {
  if (!resolved) return false
  if (resolved.isSuperadmin) return true
  return resolved.permissions.some(p => p.domain === domain && p.operation === operation)
}

/**
 * Narrow the shell's opaque permission value to a (domain, operation) pair. The shell hands over whatever the
 * nav item, action or tab declared; anything that is not such a pair (a bare string, say) is not grantable.
 */
export function isPermissionRequest(value: unknown): value is PermissionTuple {
  return typeof value === 'object' && value !== null
    && typeof (value as PermissionTuple).domain === 'string'
    && typeof (value as PermissionTuple).operation === 'string'
}

/**
 * The shell's rule: no permission declared = visible to everyone; a (domain, operation) pair is checked
 * against the user; anything else is denied (fail closed, a typo must not unlock a guarded item).
 */
export function shellAllows(resolved: ResolvedPermissions | null | undefined, permission?: unknown): boolean {
  if (permission === undefined) return true
  if (!isPermissionRequest(permission)) return false
  return resolvedHasPermission(resolved, permission.domain, permission.operation)
}
