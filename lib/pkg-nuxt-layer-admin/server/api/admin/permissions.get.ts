import { catalogEntities, isCatalogDeclared } from '@cwdev/pkg-nuxt-layer-authz/catalog'
import type { PermissionCatalogView } from '../../../shared/types/admin'

/** The entities and actions the role editor offers (`authz.actions`); `declared` is false while the app declares none. */
export default defineEventHandler(async (event): Promise<PermissionCatalogView> => {
  await requirePermission(event, 'roles:view')
  const catalog = actionCatalog()
  return { declared: isCatalogDeclared(catalog), entities: catalogEntities(catalog) }
})
