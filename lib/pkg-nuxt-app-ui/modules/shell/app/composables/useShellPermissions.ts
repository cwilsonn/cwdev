import type { ShellPermission } from '../types/shell'

export interface ShellPermissions {
  /** True when the current user may see/use something guarded by `permission` (undefined = unguarded). */
  allows: (permission?: ShellPermission) => boolean
}

const allowAll: ShellPermissions = { allows: () => true }

/**
 * Permission gate used by the nav, page actions and tabs. An authorization layer registers its resolver as the
 * `shellPermissions` Nuxt plugin provide (`$shellPermissions`). It is looked up on every check, not once, so it
 * applies wherever that layer sits in `extends` and whenever its plugin runs. Without one this allows
 * everything, so the shell works without auth. Do not shadow this composable in an app: the app wins over
 * layers and the registered resolver would be ignored.
 */
export function useShellPermissions(): ShellPermissions {
  const nuxtApp = useNuxtApp()
  return { allows: permission => ((nuxtApp.$shellPermissions as ShellPermissions | undefined) ?? allowAll).allows(permission) }
}
