import type { AuthorizationRequirement } from '../types/authorization'

export interface Permissions {
  /** True when the current user may see/use something guarded by `requirement` (undefined = unguarded). */
  can: (requirement?: AuthorizationRequirement) => boolean
}

const allowAll: Permissions = { can: () => true }

/**
 * Permission gate used by the navigation, page actions and tabs. An authorization layer registers its check as
 * the `permissions` Nuxt plugin provide (`$permissions`). It is looked up on every check, not once, so it
 * applies wherever that layer sits in `extends` and whenever its plugin runs. Without one this allows
 * everything, so the dashboard works without auth. Do not shadow this composable in an app: the app wins over
 * layers and the registered check would be ignored.
 */
export function usePermissions(): Permissions {
  const nuxtApp = useNuxtApp()
  return { can: requirement => ((nuxtApp.$permissions as Permissions | undefined) ?? allowAll).can(requirement) }
}
