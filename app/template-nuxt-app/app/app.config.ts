export default defineAppConfig({
  // Palette: the template's default (indigo/zinc); an app overrides it here.
  ui: { colors: { primary: 'indigo', neutral: 'zinc' } },
  brand: { name: 'cw template', icon: 'i-lucide-boxes' },
  navigation: {
    items: [
      { label: 'Dashboard', icon: 'i-lucide-layout-dashboard', to: '/' },
      { label: 'Projects', icon: 'i-lucide-folder-kanban', to: '/projects', permission: 'projects:view' },
      { label: 'Tasks', icon: 'i-lucide-list-checks', to: '/tasks', permission: 'tasks:view' },
      { label: 'Settings', icon: 'i-lucide-settings', to: '/settings' },
      { label: 'Components', type: 'label' },
      { label: 'Overview', icon: 'i-lucide-layout-template', to: '/kitchen', exact: true },
      { label: 'Page states', icon: 'i-lucide-panels-top-left', to: '/kitchen/states' },
      { label: 'Flush page', icon: 'i-lucide-columns-2', to: '/kitchen/flush' },
      { label: 'Dialogs', icon: 'i-lucide-message-square-warning', to: '/kitchen/dialogs' },
      { label: 'Split view', icon: 'i-lucide-columns-2', to: '/kitchen/split' },
      { label: 'Table', icon: 'i-lucide-table', to: '/kitchen/table' },
      { label: 'Rich filters', icon: 'i-lucide-list-filter', to: '/kitchen/filters' },
      { label: 'Access', icon: 'i-lucide-shield-check', to: '/kitchen/access' },
      { label: 'Restricted', icon: 'i-lucide-lock', to: '/kitchen/restricted', permission: 'users:view' },
    ],
  },
})
