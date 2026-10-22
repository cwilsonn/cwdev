import { redirectFor, type PageAccess } from '../../src/access'

declare module '#app' {
  interface PageMeta {
    /** Who may open this page: 'required' (signed in), 'guest' (signed out) or 'public'. Default: `runtimeConfig.public.auth.defaultAccess`; `/auth/**` is guest-only. */
    auth?: PageAccess
  }
}

export default defineNuxtRouteMiddleware((to) => {
  const { defaultAccess } = useRuntimeConfig().public.auth as { defaultAccess: PageAccess }
  const target = redirectFor({
    path: to.path,
    fullPath: to.fullPath,
    access: to.meta.auth,
    signedIn: useAuth().isAuthenticated.value,
    defaultAccess,
  })
  if (target) return navigateTo(target)
})
