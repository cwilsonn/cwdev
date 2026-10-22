import { DEFAULT_ROLE, SUPERADMIN_ROLE } from './rbac'

/**
 * Roles as configuration (`runtimeConfig.authz.roles`, server only: the roles matrix must never reach the
 * browser). Objects all the way down, because Nuxt concatenates config arrays across layers:
 *
 *   roles: { editor: { description: 'Edits content', permissions: { articles: ['view', 'create', 'edit'] } } }
 */
export interface RoleConfig {
  description?: string
  /** domain -> operations. */
  permissions?: Record<string, string[]>
}
export type RolesConfig = Record<string, RoleConfig>

export interface ExistingRoles {
  roles: { id: string, name: string }[]
  permissions: { roleId: string, domain: string, operation: string }[]
}

export interface RoleSyncPlan {
  rolesToCreate: { name: string, description: string | null }[]
  permissionsToAdd: { roleName: string, domain: string, operation: string }[]
}

const DESCRIPTIONS: Record<string, string> = {
  [SUPERADMIN_ROLE]: 'Superadmin: every permission',
  [DEFAULT_ROLE]: 'Default role of a signed-in user',
}

/** Throws a readable error for a config that is not the shape above (a typo should fail loudly at startup). */
export function validateRolesConfig(config: unknown): RolesConfig {
  if (config === undefined || config === null) return {}
  if (typeof config !== 'object' || Array.isArray(config)) throw new Error('authz.roles must be an object of role name -> { description?, permissions? }')
  for (const [name, role] of Object.entries(config as Record<string, unknown>)) {
    if (!name.trim()) throw new Error('authz.roles: a role needs a name')
    if (typeof role !== 'object' || role === null || Array.isArray(role)) throw new Error(`authz.roles.${name} must be an object`)
    const { description, permissions } = role as RoleConfig
    if (description !== undefined && typeof description !== 'string') throw new Error(`authz.roles.${name}.description must be a string`)
    if (permissions === undefined) continue
    if (typeof permissions !== 'object' || permissions === null || Array.isArray(permissions)) throw new Error(`authz.roles.${name}.permissions must be an object of domain -> operations`)
    for (const [domain, operations] of Object.entries(permissions)) {
      if (!domain.trim()) throw new Error(`authz.roles.${name}.permissions: a domain needs a name`)
      if (!Array.isArray(operations) || operations.some(o => typeof o !== 'string' || !o.trim())) throw new Error(`authz.roles.${name}.permissions.${domain} must be a list of operation names`)
    }
  }
  return config as RolesConfig
}

/**
 * What a sync has to write so the database holds at least what the config says. **Add-only**: a role or a
 * permission that exists but is not configured is left alone (an admin may have added it), so removing access is
 * done in the database (or a future admin UI), not by deleting it from the config. The superadmin and default
 * roles always exist.
 */
export function planRoleSync(config: RolesConfig, existing: ExistingRoles): RoleSyncPlan {
  const wanted = new Map<string, RoleConfig>([[SUPERADMIN_ROLE, {}], [DEFAULT_ROLE, {}]])
  for (const [name, role] of Object.entries(config)) wanted.set(name, { ...wanted.get(name), ...role })

  const roleIdByName = new Map(existing.roles.map(r => [r.name, r.id]))
  const have = new Set(existing.permissions.map(p => `${p.roleId}\u0000${p.domain}\u0000${p.operation}`))
  const rolesToCreate: RoleSyncPlan['rolesToCreate'] = []
  const permissionsToAdd: RoleSyncPlan['permissionsToAdd'] = []

  for (const [name, role] of wanted) {
    const id = roleIdByName.get(name)
    if (!id) rolesToCreate.push({ name, description: role.description ?? DESCRIPTIONS[name] ?? null })
    const seen = new Set<string>()
    for (const [domain, operations] of Object.entries(role.permissions ?? {})) {
      for (const operation of operations) {
        const key = `${domain}\u0000${operation}`
        if (seen.has(key)) continue
        seen.add(key)
        if (!id || !have.has(`${id}\u0000${key}`)) permissionsToAdd.push({ roleName: name, domain, operation })
      }
    }
  }
  return { rolesToCreate, permissionsToAdd }
}
