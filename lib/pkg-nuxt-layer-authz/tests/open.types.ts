/** Before an app declares anything the strings stay open, so adding the layer breaks no existing code. */
import type { EntityName, PermissionName } from '../src/rbac.ts'

export const anything: PermissionName = 'whatever:goes'
export const anyEntity: EntityName = 'whatever'
