<script setup lang="ts">
import type { ToolbarItem, ToolbarMenuItem } from '@cw/pkg-nuxt-app-ui/modules/toolbar/app/components/AppToolbar.vue'

definePageMeta({ title: 'Toolbar', icon: 'i-lucide-panel-top' })

const route = useRoute()
const toast = useToast()
const showPane = ref(true)
const locked = ref(true)
const fold = ref<'auto' | boolean>('auto')
const last = ref('')
const say = (m: string) => { last.value = m; toast.add({ title: m }) }

const items = computed<ToolbarItem[]>(() => [
  { id: 'pane', label: showPane.value ? 'Hide side pane' : 'Show side pane', icon: 'i-lucide-panel-right', active: showPane.value, pressed: showPane.value, onSelect: () => { showPane.value = !showPane.value } },
  { id: 'list', label: 'List', icon: 'i-lucide-list', active: route.path === '/kitchen/toolbar', to: '/kitchen/toolbar' },
  { id: 'states', label: 'States', icon: 'i-lucide-panels-top-left', to: '/kitchen/states' },
  { id: 'lock', label: locked.value ? 'Unlock to edit' : 'Lock editing', icon: locked.value ? 'i-lucide-lock' : 'i-lucide-lock-open', active: !locked.value, pressed: !locked.value, onSelect: () => { locked.value = !locked.value } },
  { id: 'secret', label: 'Hidden by permission', icon: 'i-lucide-eye-off', permission: 'secret' },
])

const menu: ToolbarMenuItem[][] = [
  [
    { label: 'Apply', icon: 'i-lucide-play', onSelect: () => say('Apply') },
    { label: 'Settings', icon: 'i-lucide-settings-2', onSelect: () => say('Settings') },
  ],
  [{ label: 'Admin only', icon: 'i-lucide-shield', permission: 'secret', onSelect: () => say('Admin') }],
  [{ label: 'Delete', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => say('Delete') }],
]
const mobileItems: ToolbarMenuItem[] = [{ label: 'Refresh (page action)', icon: 'i-lucide-refresh-cw', onSelect: () => say('Refresh') }]
</script>

<template>
  <AppPageBase :mobile-actions="[]">
    <template #actions>
      <UButton label="Refresh" icon="i-lucide-refresh-cw" color="neutral" variant="outline" size="sm" @click="say('Refresh')" />
    </template>
    <template #right>
      <AppToolbar :items="items" :menu="menu" :mobile-items="mobileItems" :fold="fold">
        <template #status>
          <UBadge label="Synced" color="success" variant="subtle" />
        </template>
      </AppToolbar>
    </template>

    <div class="space-y-3 p-2 text-sm">
      <p id="state">side pane: {{ showPane }} · locked: {{ locked }} · last: <span id="last">{{ last }}</span></p>
      <div class="flex gap-2">
        <UButton id="fold-auto" label="fold: auto" size="xs" color="neutral" variant="outline" @click="fold = 'auto'" />
        <UButton id="fold-on" label="fold: always" size="xs" color="neutral" variant="outline" @click="fold = true" />
        <UButton id="fold-off" label="fold: never" size="xs" color="neutral" variant="outline" @click="fold = false" />
      </div>
    </div>
  </AppPageBase>
</template>
