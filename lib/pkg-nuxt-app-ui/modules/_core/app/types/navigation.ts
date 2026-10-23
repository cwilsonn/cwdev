import type { NavigationMenuItem } from '@nuxt/ui'
import type { AuthorizationRequirement } from './authorization'

export interface NavigationItem extends Omit<NavigationMenuItem, 'children'> {
  /** Hidden unless `can(permission)`. */
  permission?: AuthorizationRequirement
  children?: NavigationItem[]
}

export interface BrandConfig {
  /** Shown beside the icon (hidden when the sidebar is collapsed). */
  name: string
  /** Shown beside the name (alone when the sidebar is collapsed). */
  icon?: string
  to?: string
}

export interface NavigationConfig {
  /** Declarative sidebar navigation; apps that fetch their navigation replace `AppSidebarMenu` instead. */
  items: NavigationItem[]
  sidebar: {
    /** User-resizable sidebar width. */
    resizable: boolean
    /** Cookie that remembers the collapsed state (SSR-safe, unlike localStorage). */
    collapsedCookie: string
    /** Group id for `UDashboardGroup` size persistence (cookie). */
    storageKey: string
  }
}

declare module '@nuxt/schema' {
  interface AppConfigInput {
    brand?: Partial<BrandConfig>
    navigation?: Partial<Omit<NavigationConfig, 'sidebar'>> & { sidebar?: Partial<NavigationConfig['sidebar']> }
  }
  interface AppConfig {
    brand: BrandConfig
    navigation: NavigationConfig
  }
}
