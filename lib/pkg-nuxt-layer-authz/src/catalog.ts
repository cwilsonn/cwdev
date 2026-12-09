import { ACTIONS, SYSTEM_ENTITIES, isPermission, permissionKey, type PermissionTuple } from './rbac'

/**
 * The runtime twin of `PermissionCatalog`: custom actions per entity, beyond `ACTIONS`. The app declares one
 * `as const` object and feeds both the type (`CustomActionsOf<typeof customActions>`) and the server
 * (`runtimeConfig.authz.actions`), so the role editor can list every entity's actions and the roles API can reject
 * an action nobody declared.
 *
 *   export const customActions = { projects: ['archive'], tasks: [] } as const
 *
 * Objects all the way down (entity -> list): Nuxt concatenates config arrays across layers, not objects of arrays
 * keyed by entity. An empty catalog means "not declared": any well-formed `entity:action` is accepted, like the
 * types, which stay plain `string` until the first entity is declared.
 */
export type ActionCatalog = Record<string, readonly string[]>

/** One row of the role editor: an entity and every action it has (standard first, then custom). */
export interface CatalogEntity {
  entity: string
  actions: string[]
  /** True for `users` / `roles`, which the cw layers guard themselves. */
  system: boolean
}

/** Throws a readable error for a catalog that is not `entity -> action names` (a typo should fail at startup). */
export function validateActionCatalog(config: unknown): ActionCatalog {
  if (config === undefined || config === null) return {}
  if (typeof config !== 'object' || Array.isArray(config)) throw new Error('authz.actions must be an object of entity -> custom action names')
  for (const [entity, actions] of Object.entries(config as Record<string, unknown>)) {
    if (!Array.isArray(actions) || actions.some(a => typeof a !== 'string')) throw new Error(`authz.actions.${entity} must be a list of action names`)
    for (const action of actions as string[]) {
      if (!isPermission(permissionKey(entity, action))) throw new Error(`authz.actions.${entity}: "${entity}:${action}" is not a valid permission (no colon or whitespace)`)
    }
  }
  return config as ActionCatalog
}

export function isCatalogDeclared(catalog: ActionCatalog): boolean {
  return Object.keys(catalog).length > 0
}

/**
 * The entities and actions the role editor lists: the system entities, then the declared ones, each with the
 * standard actions plus its custom ones. `extra` are pairs already stored on roles; an entity among them that the
 * catalog does not know is listed too (with the standard actions and whatever it holds), so the editor never hides
 * something a role has.
 */
export function catalogEntities(catalog: ActionCatalog, extra: PermissionTuple[] = []): CatalogEntity[] {
  const rows = new Map<string, CatalogEntity>()
  const add = (entity: string, actions: readonly string[], system = false) => {
    const row = rows.get(entity) ?? { entity, actions: [...ACTIONS], system }
    for (const action of actions) if (!row.actions.includes(action)) row.actions.push(action)
    rows.set(entity, row)
  }
  for (const entity of SYSTEM_ENTITIES) add(entity, catalog[entity] ?? [], true)
  for (const [entity, actions] of Object.entries(catalog)) add(entity, actions)
  for (const p of extra) add(p.entity, [p.action])
  return [...rows.values()]
}

/** Is this pair one the catalog allows? Always true while no catalog is declared. */
export function inCatalog(catalog: ActionCatalog, permission: PermissionTuple): boolean {
  if (!isCatalogDeclared(catalog)) return true
  const known = (SYSTEM_ENTITIES as readonly string[]).includes(permission.entity) || Object.hasOwn(catalog, permission.entity)
  if (!known) return false
  return (ACTIONS as readonly string[]).includes(permission.action) || (catalog[permission.entity] ?? []).includes(permission.action)
}
