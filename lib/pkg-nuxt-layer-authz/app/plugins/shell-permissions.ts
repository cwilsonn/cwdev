import { hasPermission } from '../../src/rbac'

declare module '#app' {
  interface RuntimeNuxtHooks {
    /** Raised by an authentication layer when the signed-in user changes (identical declaration there). */
    'auth:changed': () => void | Promise<void>
  }
}

/**
 * Registers the permission resolver the app shell asks (`useShellPermissions`) and loads the signed-in user's
 * permissions. The resolver is provided before the fetch, and the shell looks it up at check time, so neither
 * this layer's position in `extends` nor plugin order matters. The fetch runs wherever the permissions are
 * not already known: on the server per SSR render, in the browser only for SPA and `ssr: false` routes.
 * When the signed-in user changes in place (`auth:changed`) the permissions are read again, before the next
 * page renders.
 */
export default defineNuxtPlugin({
  name: 'cw-authz-shell-permissions',
  async setup(nuxtApp) {
    const { permissions } = usePermissions()
    nuxtApp.provide('shellPermissions', { allows: (permission?: unknown) => hasPermission(permissions.value, permission) })
    nuxtApp.hook('auth:changed', () => nuxtApp.runWithContext(refreshPermissions))
    if (!usePermissionsLoaded().value) await refreshPermissions()
  },
})
