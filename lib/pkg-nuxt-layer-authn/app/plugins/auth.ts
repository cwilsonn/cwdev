import AuthUserMenu from '../components/AuthUserMenu.vue'

/**
 * Loads the session before the first navigation (so the route middleware and the first render know who is
 * signed in), and registers the sidebar user menu for apps that also build without this layer.
 */
export default defineNuxtPlugin({
  name: 'cw-authn-session',
  async setup(nuxtApp) {
    nuxtApp.provide('authUserMenu', markRaw(AuthUserMenu))
    if (!useAuthLoaded().value) await refreshSession()
  },
})
