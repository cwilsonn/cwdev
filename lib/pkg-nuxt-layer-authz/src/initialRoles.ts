import { inCatalog, type ActionCatalog } from './catalog'
import { DEFAULT_ROLE, SUPERADMIN_ROLE, isPermission, permissionKey, type PermissionTuple } from './rbac'

/**
 * The roles a new installation starts with (`runtimeConfig.authz.initialRoles`, server only: the roles matrix
 * must never reach the browser). Objects all the way down, because Nuxt concatenates config arrays across layers:
 *
 *   initialRoles: { editor: { description: 'Edits content', permissions: { articles: ['view', 'create', 'edit'] } } }
 *
 * They are written once, into an empty `role` table, and never looked at again: roles are data from then on.
 */
export interface InitialRoleConfig {
  description?: string
  /** entity -> actions. */
  permissions?: Record<string, string[]>
}
export type InitialRolesConfig = Record<string, InitialRoleConfig>

export interface InitialRole {
  name: string
  description: string | null
  permissions: PermissionTuple[]
}

const DESCRIPTIONS: Record<string, string> = {
  [SUPERADMIN_ROLE]: 'Superadmin: every permission',
  [DEFAULT_ROLE]: 'Default role of a signed-in user',
}

/**
 * Throws a readable error for a config that is not the shape above (a typo should fail loudly at startup), and,
 * once a `catalog` is declared (`authz.actions`), for a permission it does not declare.
 */
export function validateInitialRoles(config: unknown, catalog: ActionCatalog = {}): InitialRolesConfig {
  if (config === undefined || config === null) return {}
  if (typeof config !== 'object' || Array.isArray(config)) throw new Error('authz.initialRoles must be an object of role name -> { description?, permissions? }')
  for (const [name, role] of Object.entries(config as Record<string, unknown>)) {
    if (!name.trim()) throw new Error('authz.initialRoles: a role needs a name')
    if (typeof role !== 'object' || role === null || Array.isArray(role)) throw new Error(`authz.initialRoles.${name} must be an object`)
    const { description, permissions } = role as InitialRoleConfig
    if (description !== undefined && typeof description !== 'string') throw new Error(`authz.initialRoles.${name}.description must be a string`)
    if (permissions === undefined) continue
    if (typeof permissions !== 'object' || permissions === null || Array.isArray(permissions)) throw new Error(`authz.initialRoles.${name}.permissions must be an object of entity -> actions`)
    for (const [entity, actions] of Object.entries(permissions)) {
      if (!Array.isArray(actions) || actions.some(a => typeof a !== 'string')) throw new Error(`authz.initialRoles.${name}.permissions.${entity} must be a list of action names`)
      // The one written form is `entity:action` (exactly one colon, no whitespace): a pair that cannot be written that way could never be granted.
      for (const action of actions) {
        if (!isPermission(permissionKey(entity, action))) throw new Error(`authz.initialRoles.${name}.permissions.${entity}: "${entity}:${action}" is not a valid permission (entity and action are non-empty, with no colon or whitespace)`)
        if (!inCatalog(catalog, { entity, action })) throw new Error(`authz.initialRoles.${name}.permissions.${entity}: "${entity}:${action}" is not declared in authz.actions`)
      }
    }
  }
  return config as InitialRolesConfig
}

/**
 * The roles to write on first boot: the superadmin and default roles (always), then the configured ones. The
 * config may describe and give permissions to the default role; the superadmin bypasses every check, so its
 * stored permissions are decorative.
 */
export function planInitialRoles(config: InitialRolesConfig): InitialRole[] {
  const wanted = new Map<string, InitialRoleConfig>([[SUPERADMIN_ROLE, {}], [DEFAULT_ROLE, {}]])
  for (const [name, role] of Object.entries(config)) wanted.set(name, { ...wanted.get(name), ...role })

  return [...wanted].map(([name, role]) => {
    const seen = new Set<string>()
    const permissions: PermissionTuple[] = []
    for (const [entity, actions] of Object.entries(role.permissions ?? {})) {
      for (const action of actions) {
        const key = permissionKey(entity, action)
        if (seen.has(key)) continue
        seen.add(key)
        permissions.push({ entity, action })
      }
    }
    return { name, description: role.description ?? DESCRIPTIONS[name] ?? null, permissions }
  })
}
