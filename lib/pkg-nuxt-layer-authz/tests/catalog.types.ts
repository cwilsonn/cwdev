/**
 * Compile-time checks of the permission catalog (`pnpm typecheck` runs this file with its own program, because
 * augmenting `PermissionCatalog` is global and would make every other string in a shared program strict).
 */
import type { ActionOf, CustomActionsOf, EntityName, PermissionName } from '../src/rbac.ts'

const customActions = { projects: ['archive', 'export'], tasks: ['link', 'unlink', 'automate'], notes: [] } as const

declare module '../src/rbac.ts' {
  interface PermissionCatalog extends CustomActionsOf<typeof customActions> {}
}

const ok: PermissionName[] = ['projects:edit', 'projects:archive', 'tasks:automate', 'notes:view', 'users:delete', 'roles:view']
const entity: EntityName = 'projects'
const action: ActionOf<'tasks'> = 'unlink'

// @ts-expect-error an action another entity declared
const wrongEntity: PermissionName = 'projects:automate'
// @ts-expect-error a typo
const typo: PermissionName = 'projects:archve'
// @ts-expect-error an entity nobody declared
const unknownEntity: PermissionName = 'billing:view'
// @ts-expect-error no colon
const bare: PermissionName = 'projects'
// @ts-expect-error an entity with no custom actions only has the standard ones
const noneDeclared: PermissionName = 'notes:archive'
// @ts-expect-error not an entity
const notEntity: EntityName = 'billing'
// @ts-expect-error not an action of tasks
const notAction: ActionOf<'tasks'> = 'archive'

export { ok, entity, action, wrongEntity, typo, unknownEntity, bare, noneDeclared, notEntity, notAction }
