import { hasPermission, pageDenial, type PermissionName } from '../../src/rbac'

declare module '#app' {
  interface PageMeta {
    /** The permission(s) a page needs: one `entity:action` string or a list (all required). Denied: 401 when signed out, 403 otherwise. */
    permissions?: PermissionName | PermissionName[]
  }
  interface RuntimeNuxtHooks {
    /** Raised by an authentication layer when the signed-in user changes (identical declaration there). */
    'auth:changed': () => void | Promise<void>
  }
}

/**
 * Registers the permission check the UI asks (`usePermissions` in app-ui) as `$permissions` and loads the
 * signed-in user's permissions. It is provided before the fetch, and app-ui looks it up at check time, so neither
 * this layer's position in `extends` nor plugin order matters. The fetch runs wherever the permissions are
 * not already known: on the server per SSR render, in the browser only for SPA and `ssr: false` routes.
 * When the signed-in user changes in place (`auth:changed`) the permissions are read again, before the next
 * page renders, and the open page's own `permissions` meta is checked again; so does a tab brought back to the
 * front when what its role may do changed meanwhile.
 *
 * Page-level permissions: `definePageMeta({ permissions: 'users:view' })`. This guards the
 * page, not the data behind it: the server still enforces every request (`requirePermission`). The middleware is
 * added here, not as a file in `app/middleware`: Nuxt orders file-based global middleware by layer resolution, but
 * one added by a plugin runs after all of them, so an authn layer's redirect of a signed-out visitor to sign-in
 * always comes first.
 */
const RECHECK_MS = 10_000

export default defineNuxtPlugin({
  name: 'cw-authz-permissions',
  async setup(nuxtApp) {
    const { permissions } = useUserPermissions()
    nuxtApp.provide('permissions', { can: (requirement?: unknown) => hasPermission(permissions.value, requirement) })
    addRouteMiddleware('cw-authz-page-permission', (to) => {
      const denial = pageDenial(to.meta.permissions, permissions.value)
      if (denial) return abortNavigation(createError({ statusCode: denial.status, statusMessage: denial.message, fatal: true }))
    }, { global: true })
    // The user changed under a page that is already open (another tab, a role change): if it needs a permission
    // they no longer have, show the 403. Signed out (401) is left to the authn layer, which sends them to sign in.
    const enforceOpenPage = () => {
      const denial = pageDenial(useRoute().meta.permissions, permissions.value)
      if (denial?.status === 403) showError(createError({ statusCode: 403, statusMessage: denial.message }))
    }
    nuxtApp.hook('auth:changed', () => nuxtApp.runWithContext(async () => {
      await refreshPermissions()
      enforceOpenPage()
    }))
    if (import.meta.client) {
      // What a role may do can change while a tab is open (an admin edits the role elsewhere). The server decides every
      // request anyway; this keeps the UI honest: when the tab comes back to the front, re-read the permissions (at
      // most every RECHECK_MS) and, if they changed, check the open page again.
      let checkedAt = Date.now()
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || permissions.value.role === null || Date.now() - checkedAt < RECHECK_MS) return
        checkedAt = Date.now()
        nuxtApp.runWithContext(async () => {
          if (await refreshPermissions()) enforceOpenPage()
        })
      })
    }
    if (!usePermissionsLoaded().value) await refreshPermissions()
  },
})
