import type { CustomActionsOf } from '@cwdev/pkg-nuxt-layer-authz/rbac'

/**
 * The app's entities and their custom actions beyond view/create/edit/delete (none yet). One `as const` feeds both
 * the types (every `entity:action` string is checked at compile time) and the server (`runtimeConfig.authz.actions`:
 * the role editor lists these, the roles API refuses anything else).
 */
export const customActions = { projects: [], tasks: [] } as const

/** The same catalog as runtime config (`authz.actions`), which takes plain mutable lists. */
export const actionsConfig: Record<string, string[]> = Object.fromEntries(Object.entries(customActions).map(([entity, actions]) => [entity, [...actions]]))

declare module '@cwdev/pkg-nuxt-layer-authz/rbac' {
  interface PermissionCatalog extends CustomActionsOf<typeof customActions> {}
}
