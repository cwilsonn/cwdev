<script lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

export interface ToolbarItem {
  id: string
  label: string
  icon: string
  /** Highlighted (the view you are on, a switched-on toggle). */
  active?: boolean
  /** Toggle buttons expose their state to assistive tech (`aria-pressed`). */
  pressed?: boolean
  to?: string
  onSelect?: () => void
  disabled?: boolean
  /** Hidden unless `useShellPermissions().allows(permission)`. */
  permission?: unknown
}

export type ToolbarMenuItem = DropdownMenuItem & { permission?: unknown }
</script>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'

/**
 * The cluster every page of an app shares in its navbar, always in this order:
 *
 *   items     icon buttons (views, toggles); the current one is highlighted
 *   #status   badges, a sync chip, anything that reports state
 *   menu      the trailing ⋯ menu: groups of less frequent actions, destructive ones last (colour them `error`)
 *
 * Page-specific actions (Run, New …) belong in `AppPageBase`'s own `#actions` slot, left of this.
 * Below `md` (or with `fold`) the icon buttons are hidden and the same items lead the ⋯ menu,
 * after the page's own `mobileItems`.
 */
const props = withDefaults(defineProps<{
  items?: ToolbarItem[]
  /** Groups for the ⋯ menu; empty groups are dropped and a divider separates the rest. */
  menu?: ToolbarMenuItem[][]
  /** Page-specific entries that lead the ⋯ menu when the buttons are folded away. */
  mobileItems?: ToolbarMenuItem[]
  /** `auto`: fold below md. `true`: always folded. `false`: never folded. */
  fold?: 'auto' | boolean
  menuLabel?: string
}>(), {
  items: () => [],
  menu: () => [],
  mobileItems: () => [],
  fold: 'auto',
  menuLabel: 'More actions',
})

const { allows } = useShellPermissions()
const isDesktop = useMediaQuery('(min-width: 768px)')

const visibleItems = computed(() => props.items.filter(i => allows(i.permission)))
// Only read while the menu is open (client side), so the server/client difference never reaches the markup.
const folded = computed(() => props.fold === true || (props.fold === 'auto' && !isDesktop.value))

function strip(item: ToolbarMenuItem): DropdownMenuItem {
  const { permission: _permission, ...rest } = item
  return rest
}

const menuGroups = computed<DropdownMenuItem[][]>(() => {
  const groups: DropdownMenuItem[][] = []
  if (folded.value) {
    groups.push([
      ...props.mobileItems.filter(i => allows(i.permission)).map(strip),
      ...visibleItems.value.map(i => ({
        label: i.label,
        icon: i.icon,
        to: i.to,
        disabled: i.disabled,
        onSelect: i.onSelect,
        color: i.active ? 'primary' as const : undefined,
      })),
    ])
  }
  for (const group of props.menu) {
    const entries = group.filter(i => allows(i.permission)).map(strip)
    if (entries.length) groups.push(entries)
  }
  return groups.filter(g => g.length)
})

const clusterClass = computed(() => props.fold === true ? 'hidden' : props.fold === false ? 'flex' : 'hidden md:flex')
</script>

<template>
  <div v-if="visibleItems.length" class="items-center gap-1.5" :class="clusterClass" data-toolbar="items">
    <UTooltip v-for="item in visibleItems" :key="item.id" :text="item.label">
      <UButton
        :icon="item.icon"
        :to="item.to"
        :disabled="item.disabled"
        :color="item.active ? 'primary' : 'neutral'"
        :variant="item.active ? 'soft' : 'outline'"
        size="sm"
        :aria-label="item.label"
        :aria-pressed="item.pressed"
        :data-item="item.id"
        @click="item.onSelect?.()"
      />
    </UTooltip>
    <span class="mx-0.5 h-5 w-px bg-(--ui-border)" aria-hidden="true" />
  </div>

  <slot name="status" />

  <UDropdownMenu v-if="menuGroups.length || fold !== false" :items="menuGroups" :content="{ align: 'end' }">
    <UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" size="sm" :aria-label="menuLabel" data-toolbar="menu" />
  </UDropdownMenu>
</template>
