/**
 * RBAC: single source of truth, framework-free.
 *
 * The client (`useUserPermissions`), the server guards (`requirePermission`) and seed scripts all import this
 * file, so the permission model cannot drift between them.
 *
 * Model: a role has many permissions; a permission is an (entity, action) pair, stored as two columns and
 * written everywhere else as the string `entity:action` (`projects:edit`). Entities are plural nouns. A user
 * carries one role name, which maps to a role by name. The superadmin role bypasses every check (its stored
 * permissions are decorative). Entities and actions are data: any string works, `SYSTEM_ENTITIES` and `ACTIONS`
 * only list the ones the layers ship.
 */

/** Entities the cw layers themselves guard. Apps add their own strings. */
export const SYSTEM_ENTITIES = ['users', 'roles'] as const
export type SystemEntity = (typeof SYSTEM_ENTITIES)[number]
/** Any entity string; the union only gives editors autocomplete for the system ones. */
export type Entity = SystemEntity | (string & {})

export const ACTIONS = ['view', 'create', 'edit', 'delete'] as const
export type Action = (typeof ACTIONS)[number]

/**
 * Custom actions per entity, beyond `ACTIONS`. An app declares them once and augments this interface, and every
 * permission string in the stack (`requirePermission`, `entityPermission`, `can`, page meta) is then checked at
 * compile time:
 *
 *   // shared/permissions.ts
 *   export const customActions = { projects: ['archive', 'export'], tasks: ['link', 'unlink'] } as const
 *   declare module '@cwdev/pkg-nuxt-layer-authz/rbac' {
 *     interface PermissionCatalog extends CustomActionsOf<typeof customActions> {}
 *   }
 *
 * Until an entity is declared the strings stay plain `string`, so adding the layer does not break existing code;
 * once one is, `PermissionName` is the closed union `entity:action` over the declared entities (and the system
 * ones), each with `ACTIONS` plus its custom actions. An entity with no custom action is declared as `[]`.
 */
export interface PermissionCatalog {}

/** `{ projects: readonly ['archive'] }` -> `{ projects: 'archive' }`, the shape `PermissionCatalog` is augmented with. */
export type CustomActionsOf<C extends Record<string, readonly string[]>> = { [E in keyof C]: C[E][number] }

type DeclaredEntity = keyof PermissionCatalog & string
type CustomActionOf<E extends string> = E extends keyof PermissionCatalog ? PermissionCatalog[E] & string : never

/** Entity names the catalog knows (`string` until an app declares one). */
export type EntityName = [DeclaredEntity] extends [never] ? string : DeclaredEntity | SystemEntity
/** The actions of one entity: the standard ones plus its declared custom ones (`string` until the catalog is declared). */
export type ActionOf<E extends string> = [DeclaredEntity] extends [never] ? string : Action | CustomActionOf<E>
/** Every `entity:action` string the catalog allows (`string` until an app declares an entity). */
export type PermissionName = [DeclaredEntity] extends [never]
  ? string
  : { [E in DeclaredEntity | SystemEntity]: `${E}:${Action | CustomActionOf<E>}` }[DeclaredEntity | SystemEntity]

/** Role that bypasses every permission check. */
export const SUPERADMIN_ROLE = 'admin'
/** Role a signed-in user has when none is assigned. */
export const DEFAULT_ROLE = 'user'

/** A permission as stored: one row per pair. */
export interface PermissionTuple {
  entity: string
  action: string
}

export interface RoleWithPermissions {
  id: string
  name: string
  description: string | null
  permissions: PermissionTuple[]
}

/**
 * What the browser knows about the signed-in user: its own role and that role's permissions as `entity:action`
 * strings, never the roles matrix. `role` is null when nobody is signed in.
 */
export interface UserPermissions {
  role: string | null
  isSuperadmin: boolean
  permissions: string[]
}

/** Do two resolved slices say the same thing? Order of the permissions does not matter. */
export function samePermissions(a: UserPermissions, b: UserPermissions): boolean {
  return a.role === b.role && a.isSuperadmin === b.isSuperadmin
    && a.permissions.length === b.permissions.length && a.permissions.every(p => b.permissions.includes(p))
}

/** Nobody signed in: grants nothing, and has no role (so it cannot be mistaken for a signed-in default-role user). */
export const SIGNED_OUT_PERMISSIONS: UserPermissions = Object.freeze({ role: null, isSuperadmin: false, permissions: [] })

// Exactly one colon, no whitespace: `projects:edit`, `projects:someCustomAction`.
const PERMISSION = /^([^:\s]+):([^:\s]+)$/

/** `entity:action`, the one written form of a permission. */
export function permissionKey(entity: string, action: string): string {
  return `${entity}:${action}`
}

/** Is this a well-formed `entity:action` string? */
export function isPermission(value: unknown): value is string {
  return typeof value === 'string' && PERMISSION.test(value)
}

/** Split `entity:action` into the stored pair; null when it is not well formed. */
export function parsePermission(value: unknown): PermissionTuple | null {
  const match = typeof value === 'string' ? PERMISSION.exec(value) : null
  return match ? { entity: match[1]!, action: match[2]! } : null
}

export function isSuperadminRole(roleName: string | null | undefined): boolean {
  return roleName === SUPERADMIN_ROLE
}

/** The role name to act on for a signed-in user: the assigned one, else `DEFAULT_ROLE`. */
export function effectiveRoleName(roleName: string | null | undefined): string {
  return roleName || DEFAULT_ROLE
}

/** Does `role` grant `permission` (`entity:action`)? Superadmin short-circuits; otherwise an exact match is required. A malformed permission is never granted. */
export function roleHasPermission(role: RoleWithPermissions | null | undefined, permission: string): boolean {
  const wanted = parsePermission(permission)
  if (!role || !wanted) return false
  if (isSuperadminRole(role.name)) return true
  return role.permissions.some(p => p.entity === wanted.entity && p.action === wanted.action)
}

/** The strings the browser receives for a role's stored pairs. */
export function permissionKeys(permissions: PermissionTuple[]): string[] {
  return permissions.map(p => permissionKey(p.entity, p.action))
}

/**
 * Does this user satisfy `requirement`? The same decision as `roleHasPermission`, made from the resolved shape
 * the browser holds, and the one question the UI asks about a nav item, action or tab. `requirement` is whatever
 * the item declares: nothing = visible to everyone; an `entity:action` string, or a list of them (all required),
 * is checked against the user (the superadmin passes); anything else (an object, an empty list, a string without
 * a colon) is denied even for the superadmin, so a typo can never unlock a guarded item.
 */
export function hasPermission(user: UserPermissions | null | undefined, requirement?: unknown): boolean {
  if (requirement === undefined) return true
  const list = Array.isArray(requirement) ? requirement : [requirement]
  if (list.length === 0 || !list.every(isPermission)) return false
  if (!user) return false
  if (user.isSuperadmin) return true
  return list.every(permission => user.permissions.includes(permission))
}

export type AccessDecision =
  | { allowed: true }
  | { allowed: false, status: 401 | 403, message: string }

/**
 * Decide a server request: 401 when nobody is signed in, 403 when the user's role lacks `permission`
 * (`entity:action`) or when the permission itself is malformed. `loadRole` fetches a role by name (injected so
 * this stays framework- and database-free, and testable). The superadmin role never triggers a lookup.
 */
export async function decideAccess(
  user: { role?: string | null } | null | undefined,
  permission: string,
  loadRole: (name: string) => Promise<RoleWithPermissions | null>,
): Promise<AccessDecision> {
  if (!user) return { allowed: false, status: 401, message: 'Unauthorized' }
  if (!isPermission(permission)) return { allowed: false, status: 403, message: `Forbidden: malformed permission ${JSON.stringify(permission)}` }
  const roleName = effectiveRoleName(user.role)
  if (isSuperadminRole(roleName)) return { allowed: true }
  if (!roleHasPermission(await loadRole(roleName), permission)) {
    return { allowed: false, status: 403, message: `Forbidden: missing ${permission} permission` }
  }
  return { allowed: true }
}

export interface PageDenial {
  status: 401 | 403
  message: string
}

/**
 * May this user open a page whose meta says `permissions`? That is one `entity:action` string or a list of them
 * (all required). Nothing declared = open; nobody signed in = 401; a missing permission = 403. Fails closed like
 * `hasPermission`: anything that is not a well-formed string (an object, an empty list) denies.
 */
export function pageDenial(required: unknown, user: UserPermissions | null | undefined): PageDenial | null {
  if (required === undefined) return null
  if (!user || user.role === null) return { status: 401, message: 'Sign in to open this page' }
  return hasPermission(user, required) ? null : { status: 403, message: 'You do not have permission to open this page' }
}

/** What each `defineEntity` operation needs: reading is `view`, writing is `create` / `edit` / `delete`. */
const ENTITY_OPERATION_ACTION: Record<string, Action> = { list: 'view', get: 'view', create: 'create', update: 'edit', delete: 'delete' }

/** The action an entity operation needs, or undefined for one we do not know (callers deny). */
export function entityOperationAction(entityOperation: string): Action | undefined {
  return Object.hasOwn(ENTITY_OPERATION_ACTION, entityOperation) ? ENTITY_OPERATION_ACTION[entityOperation] : undefined
}
