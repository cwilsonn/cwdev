import { hasPermission } from '../../src/rbac'

/**
 * Registers the permission resolver the app shell asks (`useShellPermissions`) and loads the signed-in user's
 * permissions. The resolver is provided before the fetch, and the shell looks it up at check time, so neither
 * this layer's position in `extends` nor plugin order matters. The fetch runs wherever the permissions are
 * not already known: on the server per SSR render, in the browser only for SPA and `ssr: false` routes.
 */
export default defineNuxtPlugin({
  name: 'cw-authz-shell-permissions',
  async setup(nuxtApp) {
    const { permissions } = usePermissions()
    nuxtApp.provide('shellPermissions', { allows: (permission?: unknown) => hasPermission(permissions.value, permission) })
    if (!usePermissionsLoaded().value) await refreshPermissions()
  },
})
