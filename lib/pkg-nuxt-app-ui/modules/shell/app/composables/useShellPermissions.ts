import type { ShellPermission } from '../types/shell'

export interface ShellPermissions {
  /** True when the current user may see/use something guarded by `permission` (undefined = unguarded). */
  allows: (permission?: ShellPermission) => boolean
}

/**
 * Permission gate used by the nav, page actions and tabs. This default allows everything so the shell
 * works without auth. An authorization layer listed BEFORE this one in `extends` provides a composable
 * with the same name and wins (verified in spike S1: earlier extends entries override later ones).
 */
export function useShellPermissions(): ShellPermissions {
  return { allows: () => true }
}
