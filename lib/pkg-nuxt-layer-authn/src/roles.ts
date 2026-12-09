/**
 * Role names the `admin()` plugin is configured with. They must equal `DEFAULT_ROLE` and `SUPERADMIN_ROLE`
 * in `@cwdev/pkg-nuxt-layer-authz/rbac` (authn does not import authz; `tests/roles.test.ts` keeps them equal).
 */
export const DEFAULT_ROLE = 'user'
export const SUPERADMIN_ROLE = 'admin'
