import { shellAllows } from '../../src/rbac'

/**
 * Registers the permission resolver the app shell asks (`useShellPermissions`), so it works wherever this layer
 * sits in `extends`. The current user's permissions are fetched once per SSR render (cookie forwarded) and ride
 * the payload to the browser; a signed-out visitor resolves to no permissions, so guarded items stay hidden.
 */
export default defineNuxtPlugin({
  name: 'cw-authz-permissions',
  async setup() {
    const { me } = usePermissions()
    if (import.meta.server) await refreshPermissions()
    return { provide: { shellPermissions: { allows: (permission?: unknown) => shellAllows(me.value, permission) } } }
  },
})
