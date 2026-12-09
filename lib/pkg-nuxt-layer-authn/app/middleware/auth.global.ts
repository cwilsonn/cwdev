import type { PageAuth } from '../../src/access'

declare module '#app' {
  interface PageMeta {
    /** `true`: signed-in users only. `false`: everyone. `'guest'`: signed-out visitors only. Unset: see `requireGlobalAuth` in `AuthConfig`. */
    auth?: PageAuth
  }
}

export default defineNuxtRouteMiddleware((to) => {
  const target = useAuthGuard().targetFor(to)
  if (target) return navigateTo(target)
})
