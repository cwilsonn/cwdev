<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { PageAction } from '../types/shell'

/**
 * The page action cluster, data-driven by `PageAction[]` (permission filter first, then the layout rule
 * documented on `PageAction`). `AppPageBase` renders it in its `#actions` slot by default; a page that
 * overrides the slot puts it back next to its own content: `<StatusBadge /><AppPageActions :actions="actions" />`.
 *
 * Desktop (md and up): exposed actions as buttons, then the rest in a dropdown. Below md everything is one ⋯ menu.
 * Breakpoints are CSS only, so server and client markup are identical.
 */
const props = defineProps<{ actions: PageAction[] }>()

const { allows } = useShellPermissions()

const permitted = computed(() => props.actions.filter(a => allows(a.permission)))
const exposed = computed(() => permitted.value.length === 1 ? permitted.value : permitted.value.filter(a => a.exposed))
const tucked = computed(() => permitted.value.length === 1 ? [] : permitted.value.filter(a => !a.exposed))

const toItem = (a: PageAction): DropdownMenuItem => ({ label: a.label, icon: a.icon, color: a.color, disabled: a.disabled, to: a.to, onSelect: a.onSelect })
const tuckedItems = computed(() => [tucked.value.map(toItem)])
const allItems = computed(() => [permitted.value.map(toItem)])
</script>

<template>
  <template v-if="permitted.length">
    <div class="hidden items-center gap-2 md:flex" data-actions="desktop">
      <UButton
        v-for="(action, i) in exposed"
        :key="action.label ?? i"
        :label="action.label"
        :icon="action.icon"
        :to="action.to"
        :color="action.color ?? (i === 0 ? 'primary' : 'neutral')"
        :variant="action.variant ?? (i === 0 ? 'solid' : 'outline')"
        :disabled="action.disabled"
        :loading="action.loading"
        size="sm"
        @click="action.onSelect?.()"
      />
      <UDropdownMenu v-if="tucked.length" :items="tuckedItems" :content="{ align: 'end' }">
        <UButton v-if="exposed.length" icon="i-lucide-ellipsis" color="neutral" variant="ghost" size="sm" aria-label="More actions" />
        <UButton v-else label="Actions" trailing-icon="i-lucide-chevron-down" color="neutral" variant="outline" size="sm" />
      </UDropdownMenu>
    </div>

    <UDropdownMenu :items="allItems" :content="{ align: 'end' }" class="md:hidden">
      <UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" size="sm" aria-label="More actions" data-actions="mobile" />
    </UDropdownMenu>
  </template>
</template>
