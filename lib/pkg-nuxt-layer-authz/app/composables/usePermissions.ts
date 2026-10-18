import { NO_PERMISSIONS, resolvedHasPermission, type Operation, type ResolvedPermissions } from '../../src/rbac'

const KEY = 'authz:me'

/** The signed-in user's resolved permissions (own slice only), filled by the plugin and by `refreshPermissions`. */
export function usePermissions() {
  const me = useState<ResolvedPermissions>(KEY, () => NO_PERMISSIONS)
  const role = computed(() => me.value.role)
  const isSuperadmin = computed(() => me.value.isSuperadmin)
  /** Mirrors the server's `roleHasPermission`: superadmin short-circuits, otherwise an exact match. */
  function can(domain: string, operation: Operation | (string & {})): boolean {
    return resolvedHasPermission(me.value, domain, operation)
  }
  return { me, role, isSuperadmin, can }
}

/** Re-read the current user's permissions (after sign-in, sign-out or a role change). Signed out = no permissions. */
export async function refreshPermissions() {
  const me = useState<ResolvedPermissions>(KEY, () => NO_PERMISSIONS)
  try {
    me.value = await useRequestFetch()<ResolvedPermissions>('/api/me/permissions')
  }
  catch {
    me.value = NO_PERMISSIONS
  }
}
