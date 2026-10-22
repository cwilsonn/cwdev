/**
 * RBAC: single source of truth, framework-free.
 *
 * The client (`usePermissions`), the server guards (`requirePermission`) and seed scripts all import this
 * file, so the permission model cannot drift between them.
 *
 * Model: a role has many permissions; a permission is a (domain, operation) tuple. A user carries one role
 * name, which maps to a role by name. The superadmin role bypasses every check (its stored permissions are
 * decorative). Domains are data: any string works, `SYSTEM_DOMAINS` only lists the ones the layers ship.
 */

/** Domains the cw layers themselves guard. Apps add their own strings. */
export const SYSTEM_DOMAINS = ['users', 'roles'] as const
export type SystemDomain = (typeof SYSTEM_DOMAINS)[number]
/** Any domain string; the union only gives editors autocomplete for the system ones. */
export type Domain = SystemDomain | (string & {})

export const OPERATIONS = ['view', 'create', 'edit', 'delete'] as const
export type Operation = (typeof OPERATIONS)[number]

/** Role that bypasses every permission check. */
export const SUPERADMIN_ROLE = 'admin'
/** Role a signed-in user has when none is assigned. */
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

/**
 * What the browser knows about the signed-in user: its own role and that role's permissions, never the roles
 * matrix. `role` is null when nobody is signed in.
 */
export interface UserPermissions {
  role: string | null
  isSuperadmin: boolean
  permissions: PermissionTuple[]
}

/** Nobody signed in: grants nothing, and has no role (so it cannot be mistaken for a signed-in default-role user). */
export const SIGNED_OUT_PERMISSIONS: UserPermissions = Object.freeze({ role: null, isSuperadmin: false, permissions: [] })

export function isSuperadminRole(roleName: string | null | undefined): boolean {
  return roleName === SUPERADMIN_ROLE
}

/** The role name to act on for a signed-in user: the assigned one, else `DEFAULT_ROLE`. */
export function effectiveRoleName(roleName: string | null | undefined): string {
  return roleName || DEFAULT_ROLE
}

/** Does `role` grant `operation` on `domain`? Superadmin short-circuits; otherwise an exact match is required. */
export function roleHasPermission(role: RoleWithPermissions | null | undefined, domain: string, operation: string): boolean {
  if (!role) return false
  if (isSuperadminRole(role.name)) return true
  return role.permissions.some(p => p.domain === domain && p.operation === operation)
}

/** Narrow an unknown value to a (domain, operation) pair. */
export function isPermissionTuple(value: unknown): value is PermissionTuple {
  return typeof value === 'object' && value !== null
    && typeof (value as PermissionTuple).domain === 'string'
    && typeof (value as PermissionTuple).operation === 'string'
}

/**
 * Does this user have `permission`? The same decision as `roleHasPermission`, made from the resolved shape
 * the browser holds, and the one question the app shell asks about a nav item, action or tab. `permission` is
 * whatever the item declares: nothing = visible to everyone; a (domain, operation) pair is checked against the
 * user (the superadmin passes); anything else (a bare string, say) is denied even for the superadmin, so a
 * typo can never unlock a guarded item.
 */
export function hasPermission(user: UserPermissions | null | undefined, permission?: unknown): boolean {
  if (permission === undefined) return true
  if (!isPermissionTuple(permission)) return false
  if (!user) return false
  if (user.isSuperadmin) return true
  return user.permissions.some(p => p.domain === permission.domain && p.operation === permission.operation)
}

export type AccessDecision =
  | { allowed: true }
  | { allowed: false, status: 401 | 403, message: string }

/**
 * Decide a server request: 401 when nobody is signed in, 403 when the user's role lacks the permission.
 * `loadRole` fetches a role by name (injected so this stays framework- and database-free, and testable).
 * The superadmin role never triggers a lookup.
 */
export async function decideAccess(
  user: { role?: string | null } | null | undefined,
  domain: string,
  operation: string,
  loadRole: (name: string) => Promise<RoleWithPermissions | null>,
): Promise<AccessDecision> {
  if (!user) return { allowed: false, status: 401, message: 'Unauthorized' }
  const roleName = effectiveRoleName(user.role)
  if (isSuperadminRole(roleName)) return { allowed: true }
  if (!roleHasPermission(await loadRole(roleName), domain, operation)) {
    return { allowed: false, status: 403, message: `Forbidden: missing ${domain}:${operation} permission` }
  }
  return { allowed: true }
}

export interface PageDenial {
  status: 401 | 403
  message: string
}

/**
 * May this user open a page whose meta says `permission`? That is one `(domain, operation)` pair or a list of
 * them (all required). Nothing declared = open; nobody signed in = 401; a missing permission = 403. Fails
 * closed like the shell does: anything that is not a pair (a bare string, an empty list) denies.
 */
export function pageDenial(required: unknown, user: UserPermissions | null | undefined): PageDenial | null {
  if (required === undefined) return null
  if (!user || user.role === null) return { status: 401, message: 'Sign in to open this page' }
  const list = Array.isArray(required) ? required : [required]
  const allowed = list.length > 0 && list.every(p => isPermissionTuple(p) && hasPermission(user, p))
  return allowed ? null : { status: 403, message: 'You do not have permission to open this page' }
}

/** What each `defineEntity` operation needs: reading is `view`, writing is `create` / `edit` / `delete`. */
const ENTITY_OPERATION_PERMISSION: Record<string, Operation> = { list: 'view', get: 'view', create: 'create', update: 'edit', delete: 'delete' }

/** The permission operation an entity operation needs, or undefined for one we do not know (callers deny). */
export function entityOperationPermission(entityOperation: string): Operation | undefined {
  return Object.hasOwn(ENTITY_OPERATION_PERMISSION, entityOperation) ? ENTITY_OPERATION_PERMISSION[entityOperation] : undefined
}
