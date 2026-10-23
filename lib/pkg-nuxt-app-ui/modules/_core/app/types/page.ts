import type { AuthorizationRequirement } from './authorization'

/**
 * One entry of an `AppActions` list (a page header via `AppPageBase`'s `actions`, a table row, a card...).
 * Layout rule: `exposed` actions are buttons (the first solid primary, the rest outline neutral, unless
 * `color`/`variant` say otherwise); the others go in a dropdown. A lone action is always a button; with
 * two or more and none exposed, everything is in the dropdown.
 */
export interface AppAction {
  /** Hidden unless `usePermissions().can(permission)`. */
  permission?: AuthorizationRequirement
  /** Always visible as a button instead of tucked into the dropdown. */
  exposed?: boolean
  label?: string
  icon?: string
  to?: string
  color?: 'neutral' | 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error'
  variant?: 'solid' | 'outline' | 'soft' | 'subtle' | 'ghost' | 'link'
  disabled?: boolean
  loading?: boolean
  onSelect?: () => void
}

export interface PageTab {
  /** Hidden unless `usePermissions().can(permission)`. */
  permission?: AuthorizationRequirement
  label: string
  icon?: string
  to: string
  exact?: boolean
  badge?: string | number
}

export interface PageBreadcrumbItem {
  label: string
  to?: string
  icon?: string
}
