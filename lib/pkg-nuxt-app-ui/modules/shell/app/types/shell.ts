import type { NavigationMenuItem } from '@nuxt/ui'

/**
 * Opaque permission value. The shell never interprets it: it hands it to `useShellPermissions().allows()`,
 * whose default allows everything and which an authorization layer overrides. For the RBAC layer this is
 * `{ domain, operation }`.
 */
export type ShellPermission = unknown

export interface ShellNavItem extends Omit<NavigationMenuItem, 'children'> {
  /** Hidden unless `allows(permission)`. */
  permission?: ShellPermission
  children?: ShellNavItem[]
}

export interface ShellBrand {
  /** Shown beside (or, collapsed, instead of) the name. */
  icon?: string
  to?: string
  /** Defaults to `shell.appName`. */
  name?: string
}

export interface ShellConfig {
  appName: string
  brand: ShellBrand
  /** Declarative sidebar navigation; apps that fetch their nav replace `AppSidebarMenu` instead. */
  nav: ShellNavItem[]
  /** Group id for `UDashboardGroup` size persistence (cookie). */
  storageKey: string
  sidebar: {
    /** User-resizable sidebar width. */
    resizable: boolean
    /** Cookie that remembers the collapsed state (SSR-safe, unlike localStorage). */
    collapsedCookie: string
  }
}

/**
 * One entry of an `AppActions` list (a page header via `AppPageBase`'s `actions`, a table row, a card...).
 * Layout rule: `exposed` actions are buttons (the first solid primary, the rest outline neutral, unless
 * `color`/`variant` say otherwise); the others go in a dropdown. A lone action is always a button; with
 * two or more and none exposed, everything is in the dropdown.
 */
export interface AppAction {
  /** Hidden unless `useShellPermissions().allows(permission)`. */
  permission?: ShellPermission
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
  /** Hidden unless `useShellPermissions().allows(permission)`. */
  permission?: ShellPermission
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

declare module '@nuxt/schema' {
  interface AppConfigInput {
    shell?: Partial<Omit<ShellConfig, 'sidebar'>> & { sidebar?: Partial<ShellConfig['sidebar']> }
  }
  interface AppConfig {
    shell: ShellConfig
  }
}
