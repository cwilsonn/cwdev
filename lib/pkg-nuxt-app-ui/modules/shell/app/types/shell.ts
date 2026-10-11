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

declare module '@nuxt/schema' {
  interface AppConfigInput {
    shell?: Partial<Omit<ShellConfig, 'sidebar'>> & { sidebar?: Partial<ShellConfig['sidebar']> }
  }
  interface AppConfig {
    shell: ShellConfig
  }
}
