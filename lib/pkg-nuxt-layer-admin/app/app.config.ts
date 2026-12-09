// The layer's pages join the app's sidebar: Nuxt merges app.config arrays across layers, the app's items first,
// so these come after them. An app that wants them elsewhere lists the same items itself.
export default defineAppConfig({
  navigation: {
    items: [
      { label: 'Admin', type: 'label', permission: 'users:view' },
      { label: 'Users', icon: 'i-lucide-users', to: '/admin/users', permission: 'users:view' },
      { label: 'Roles', icon: 'i-lucide-shield-check', to: '/admin/roles', permission: 'roles:view' },
    ],
  },
})
