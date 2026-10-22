import { hasPermission, pageDenial, type PermissionTuple } from '../../src/rbac'

declare module '#app' {
  interface PageMeta {
    /** The permission(s) a page needs: one `{ domain, operation }` pair or a list (all required). Denied: 401 when signed out, 403 otherwise. */
    permission?: PermissionTuple | PermissionTuple[]
  }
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
 * page renders, and the open page's own `permission` meta is checked again.
 *
 * Page-level permissions: `definePageMeta({ permission: { domain: 'users', operation: 'view' } })`. This guards the
 * page, not the data behind it: the server still enforces every request (`requirePermission`). The middleware is
 * added here, not as a file in `app/middleware`: Nuxt orders file-based global middleware by layer resolution, but
 * one added by a plugin runs after all of them, so an authn layer's redirect of a signed-out visitor to sign-in
 * always comes first.
 */
export default defineNuxtPlugin({
  name: 'cw-authz-shell-permissions',
  async setup(nuxtApp) {
    const { permissions } = usePermissions()
    nuxtApp.provide('shellPermissions', { allows: (permission?: unknown) => hasPermission(permissions.value, permission) })
    addRouteMiddleware('cw-authz-page-permission', (to) => {
      const denial = pageDenial(to.meta.permission, permissions.value)
      if (denial) return abortNavigation(createError({ statusCode: denial.status, statusMessage: denial.message, fatal: true }))
    }, { global: true })
    nuxtApp.hook('auth:changed', () => nuxtApp.runWithContext(async () => {
      await refreshPermissions()
      // The user changed under a page that is already open (another tab, a role change): if it needs a permission
      // they no longer have, show the 403. Signed out (401) is left to the authn layer, which sends them to sign in.
      const denial = pageDenial(useRoute().meta.permission, permissions.value)
      if (denial?.status === 403) showError(createError({ statusCode: 403, statusMessage: denial.message }))
    }))
    if (!usePermissionsLoaded().value) await refreshPermissions()
  },
})
