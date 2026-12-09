import AuthUserMenu from '../components/AuthUserMenu.vue'

/**
 * Loads the session before the first navigation (so the route middleware and the first render know who is
 * signed in), and registers the sidebar user menu as `$authUserMenu`, which the dashboard layout of `@cwdev/pkg-nuxt-app-ui` renders in the sidebar footer.
 */
export default defineNuxtPlugin({
  name: 'cw-authn-session',
  async setup(nuxtApp) {
    nuxtApp.provide('authUserMenu', markRaw(AuthUserMenu))
    if (!useAuthLoaded().value) await refreshSession()
  },
})
