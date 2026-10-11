import type { ShellConfig } from './types/shell'

// Defaults only: an app's own app.config wins (layers merge below the app).
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'indigo',
      neutral: 'zinc',
    },
  },
  shell: {
    appName: 'App',
    brand: { icon: 'i-lucide-layers', to: '/' },
    nav: [],
    storageKey: 'dashboard',
    sidebar: { resizable: false, collapsedCookie: 'cw-sidebar-collapsed' },
  } satisfies ShellConfig,
})
