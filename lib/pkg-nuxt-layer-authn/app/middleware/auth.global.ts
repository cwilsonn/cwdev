import { redirectFor, type PageAuth } from '../../src/access'

declare module '#app' {
  interface PageMeta {
    /** `true`: signed-in users only. `false`: everyone. `'guest'`: signed-out visitors only. Unset: see `requireGlobalAuth` in `AuthConfig`. */
    auth?: PageAuth
  }
}

export default defineNuxtRouteMiddleware((to) => {
  const target = redirectFor({
    path: to.path,
    fullPath: to.fullPath,
    meta: to.meta.auth,
    redirect: to.query.redirect,
    signedIn: useAuth().isAuthenticated.value,
    config: useAuthConfig(),
  })
  if (target) return navigateTo(target)
})
