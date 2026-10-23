import { SIGNED_OUT_PERMISSIONS, hasPermission, type PermissionName, type UserPermissions } from '../../src/rbac'

// Shared by the plugin, `useUserPermissions` and `refreshPermissions`. `loaded` rides the SSR payload, so the
// browser knows whether the server already answered and only fetches when it did not (SPA, `ssr: false` routes).
const useUserPermissionsState = () => useState<UserPermissions>('authz:user-permissions', () => SIGNED_OUT_PERMISSIONS)
export const usePermissionsLoaded = () => useState<boolean>('authz:loaded', () => false)

/** The signed-in user's permissions (own slice only), with `can('entity:action')` to check one or a list. */
export function useUserPermissions() {
  const permissions = useUserPermissionsState()
  const role = computed(() => permissions.value.role)
  const isSuperadmin = computed(() => permissions.value.isSuperadmin)
  /** Mirrors the server's `roleHasPermission`: superadmin short-circuits, otherwise an exact match; a list needs every entry. */
  function can(requirement: PermissionName | PermissionName[]): boolean {
    return hasPermission(permissions.value, requirement)
  }
  return { permissions, role, isSuperadmin, can }
}

/**
 * Re-read the signed-in user's permissions (after sign-in, sign-out or a role change). A 401 means signed
 * out and resolves to no permissions. Any other failure keeps what is there, is logged, and leaves
 * `loaded` false so the browser tries again instead of treating an outage as "signed out".
 */
export async function refreshPermissions() {
  const permissions = useUserPermissionsState()
  const loaded = usePermissionsLoaded()
  try {
    permissions.value = await useRequestFetch()<UserPermissions>('/api/me/permissions')
    loaded.value = true
  }
  catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) {
      permissions.value = SIGNED_OUT_PERMISSIONS
      loaded.value = true
    }
    else {
      console.error('[authz] could not load the current user\'s permissions', error)
    }
  }
}
