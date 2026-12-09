import type { CatalogEntity } from '@cwdev/pkg-nuxt-layer-authz/catalog'
import type { RoleWithPermissions } from '@cwdev/pkg-nuxt-layer-authz/rbac'

export type { ManagedUser } from '@cwdev/pkg-nuxt-layer-authn/userRules'

/** A role as the admin pages show it: its permissions and how many accounts hold it. */
export interface AdminRole extends RoleWithPermissions {
  holders: number
}

export interface PermissionCatalogView {
  /** False while the app declares no `authz.actions`: then any well-formed `entity:action` may be granted. */
  declared: boolean
  entities: CatalogEntity[]
}
