import { inCatalog, type ActionCatalog } from './catalog'
import { DEFAULT_ROLE, SUPERADMIN_ROLE, isPermission, parsePermission, permissionKey, type PermissionTuple } from './rbac'

/**
 * What may be done to a role, framework- and database-free so it can be tested. The server utils in
 * `server/utils/roles.ts` load the facts, ask these, and write. Who may ask at all (the superadmin) is the route's
 * business, not this file's.
 */

/** The superadmin and the default role always exist: everything else assumes them. */
export const PROTECTED_ROLES: readonly string[] = [SUPERADMIN_ROLE, DEFAULT_ROLE]

/** Role names are stored on users as plain text, so they are kept simple and never renamed. */
export const ROLE_NAME = /^[a-z][a-z0-9-]{0,47}$/

export interface RoleRefusal {
  status: 400 | 404 | 409 | 422
  message: string
}

export function checkRoleCreate(name: string, existingNames: readonly string[]): RoleRefusal | null {
  if (!ROLE_NAME.test(name)) return { status: 422, message: 'A role name is lowercase letters, digits and hyphens, starting with a letter (at most 48 characters)' }
  if (existingNames.includes(name)) return { status: 409, message: `A role named "${name}" already exists` }
  return null
}

/** A role still held by users cannot be deleted (they would silently lose every permission): reassign them first. */
export function checkRoleDelete(role: { name: string } | null, holders: number): RoleRefusal | null {
  if (!role) return { status: 404, message: 'Role not found' }
  if (PROTECTED_ROLES.includes(role.name)) return { status: 400, message: `The ${role.name} role cannot be deleted` }
  if (holders > 0) return { status: 409, message: `${holders} ${holders === 1 ? 'user has' : 'users have'} this role; give them another role first` }
  return null
}

/**
 * Replace a role's permissions with `next` (`entity:action` strings). Refused for the superadmin (it bypasses every
 * check; a stored set would only mislead), for a malformed string, and for a pair the catalog does not declare,
 * unless the role already holds it: a pair seeded or stored before the catalog changed can be kept (the editor
 * shows it, flagged) but no new unknown pair can be added. Returns the deduped pairs to store.
 */
export function planRolePermissions(
  role: { name: string, permissions: PermissionTuple[] } | null,
  next: readonly unknown[],
  catalog: ActionCatalog,
): { refusal: RoleRefusal } | { permissions: PermissionTuple[] } {
  if (!role) return { refusal: { status: 404, message: 'Role not found' } }
  if (role.name === SUPERADMIN_ROLE) return { refusal: { status: 400, message: 'The admin role has every permission; it has no list to edit' } }
  const held = new Set(role.permissions.map(p => permissionKey(p.entity, p.action)))
  const seen = new Set<string>()
  const permissions: PermissionTuple[] = []
  for (const value of next) {
    const pair = isPermission(value) ? parsePermission(value) : null
    if (!pair) return { refusal: { status: 422, message: `${JSON.stringify(value)} is not an entity:action permission` } }
    const key = permissionKey(pair.entity, pair.action)
    if (seen.has(key)) continue
    if (!held.has(key) && !inCatalog(catalog, pair)) return { refusal: { status: 422, message: `${key} is not a declared permission` } }
    seen.add(key)
    permissions.push(pair)
  }
  return { permissions }
}
