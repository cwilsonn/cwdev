import type { BrandConfig, CommandPaletteConfig, NavigationConfig } from './types/navigation'

// Defaults only: an app's own app.config wins (layers merge below the app).
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'indigo',
      neutral: 'zinc',
    },
  },
  brand: { name: 'App', icon: 'i-lucide-layers', to: '/' } satisfies BrandConfig,
  commandPalette: { placeholder: 'Search…' } satisfies CommandPaletteConfig,
  navigation: {
    items: [],
    sidebar: { resizable: false, collapsedCookie: 'cw-sidebar-collapsed', storageKey: 'dashboard' },
  } satisfies NavigationConfig,
})
