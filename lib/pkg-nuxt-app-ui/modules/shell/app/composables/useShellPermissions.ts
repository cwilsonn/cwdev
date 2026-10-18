import type { ShellPermission } from '../types/shell'

export interface ShellPermissions {
  /** True when the current user may see/use something guarded by `permission` (undefined = unguarded). */
  allows: (permission?: ShellPermission) => boolean
}

const allowAll: ShellPermissions = { allows: () => true }

/**
 * Permission gate used by the nav, page actions and tabs. An authorization layer registers its resolver as the
 * `shellPermissions` Nuxt plugin provide (`$shellPermissions`), so it applies wherever that layer sits in
 * `extends`. Without one this allows everything, so the shell works without auth.
 */
export function useShellPermissions(): ShellPermissions {
  return (useNuxtApp().$shellPermissions as ShellPermissions | undefined) ?? allowAll
}
