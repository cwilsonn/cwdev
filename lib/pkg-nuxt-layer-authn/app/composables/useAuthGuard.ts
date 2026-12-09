import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { redirectFor } from '../../src/access'

/** The route guard: where a visitor on a route would be sent, shared by the global middleware and the cross-tab sync. */
export function useAuthGuard() {
  const { isAuthenticated } = useAuth()
  const config = useAuthConfig()
  return {
    /** The path to redirect to for `route`, or null when the visitor may stay. */
    targetFor: (route: Pick<RouteLocationNormalizedLoaded, 'path' | 'fullPath' | 'meta' | 'query'>) => redirectFor({
      path: route.path,
      fullPath: route.fullPath,
      meta: route.meta.auth,
      redirect: route.query.redirect,
      signedIn: isAuthenticated.value,
      config,
    }),
  }
}
