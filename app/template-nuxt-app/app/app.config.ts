export default defineAppConfig({
  // Palette override check: the layer's default is indigo/zinc.
  ui: { colors: { primary: 'orange', neutral: 'stone' } },
  shell: {
    appName: 'cw template',
    brand: { icon: 'i-lucide-boxes' },
    nav: [
      { label: 'Overview', icon: 'i-lucide-layout-dashboard', to: '/' },
      { label: 'Page states', icon: 'i-lucide-panels-top-left', to: '/states' },
      { label: 'Flush page', icon: 'i-lucide-columns-2', to: '/flush' },
      { label: 'Table', icon: 'i-lucide-table', to: '/table' },
      { label: 'Toolbar', icon: 'i-lucide-panel-top', to: '/toolbar' },
      { label: 'Split view', icon: 'i-lucide-columns-2', to: '/split' },
      { label: 'Dialogs', icon: 'i-lucide-message-square-warning', to: '/dialogs' },
    ],
  },
})
