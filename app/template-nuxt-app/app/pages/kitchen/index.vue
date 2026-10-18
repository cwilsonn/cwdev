<script setup lang="ts">
definePageMeta({ title: 'Overview', icon: 'i-lucide-layout-dashboard' })

const toast = useToast()
// Where this page was first rendered: 'server' with SSR, 'client' in SPA mode (state is serialised, so it survives hydration).
const renderedOn = useState('renderedOn', () => (import.meta.server ? 'server' : 'client'))
// Pages (or layers) add palette groups; they follow reactive data and disappear with the page.
useCommandPalette().register('demo', () => ({
  id: 'demo',
  label: 'Demo actions',
  items: [{ label: 'Say hello', icon: 'i-lucide-hand', onSelect: () => toast.add({ title: 'Hello from the palette' }) }],
}))

const tabs = [
  { label: 'Summary', to: '/kitchen', exact: true },
  { label: 'States', to: '/kitchen/states', badge: 3 },
  { label: 'Flush', to: '/kitchen/flush' },
]
</script>

<template>
  <AppPageBase
    flush
    :tabs="tabs"
    :actions="[
      { label: 'Notify', icon: 'i-lucide-bell', exposed: true, onSelect: () => toast.add({ title: 'Hello from the shell' }) },
      { label: 'Export', icon: 'i-lucide-download', exposed: true, onSelect: () => toast.add({ title: 'Export' }) },
      { label: 'Duplicate', icon: 'i-lucide-copy', onSelect: () => toast.add({ title: 'Duplicate' }) },
      { label: 'Hidden by permission', icon: 'i-lucide-eye-off', permission: 'secret', onSelect: () => {} },
      { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => toast.add({ title: 'Delete', color: 'error' }) },
    ]"
  >
    <AppPageContent>
      <p id="mode" class="text-sm text-muted">rendered on: {{ renderedOn }}</p>
      <AppSection title="Shell overview">
        <p class="text-sm text-muted">
          Sidebar, command palette (⌘K), colour toggle and page chrome come from @cw/pkg-nuxt-app-ui. Page content is composed from AppPageContent, AppSection and AppPropertyList: one border, no radius.
        </p>
        <UButton class="mt-3" label="Primary colour check" />
      </AppSection>
      <AppSection title="AppActions in a section header">
        <template #actions>
          <AppActions
            compact
            size="xs"
            :actions="[
              { label: 'Pin', icon: 'i-lucide-pin', exposed: true, onSelect: () => toast.add({ title: 'Pin' }) },
              { label: 'Archive', icon: 'i-lucide-archive', onSelect: () => toast.add({ title: 'Archive' }) },
              { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => toast.add({ title: 'Delete', color: 'error' }) },
            ]"
          />
        </template>
        <p class="text-sm text-muted">The same component as the page header, in compact form: icon-only exposed buttons, the rest behind ⋯.</p>
      </AppSection>
      <AppSection title="Properties" flush>
        <AppPropertyList>
          <AppProperty label="Status"><StatusBadge status="active" /></AppProperty>
          <AppProperty label="Owner" value="Ada" />
          <AppProperty label="Due" :value="null" />
        </AppPropertyList>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
