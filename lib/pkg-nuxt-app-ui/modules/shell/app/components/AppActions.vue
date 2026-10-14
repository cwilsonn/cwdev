<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { AppAction } from '../types/shell'

/**
 * Data-driven actions: the same cluster for a page header, a table row, a card. Permission filter first,
 * then the layout rule documented on `AppAction`: exposed actions are buttons, the rest sit in a dropdown.
 *
 *   <AppActions :actions="[{ label: 'Edit', icon: 'i-lucide-pencil', exposed: true, onSelect: edit }, { label: 'Delete', color: 'error', onSelect: del }]" />
 *
 * - `compact`: dense contexts (rows, cards). Exposed buttons are icon-only ghost buttons (the label becomes the
 *   tooltip and aria-label) and the dropdown trigger is a bare ⋯. Pair it with `size="xs"`.
 * - `fold-below`: below that breakpoint the whole cluster becomes one ⋯ menu (page headers use `md`). Unset: never folds.
 *   Breakpoints are CSS only, so server and client markup are identical.
 */
const props = withDefaults(defineProps<{
  actions: AppAction[]
  size?: 'xs' | 'sm' | 'md'
  compact?: boolean
  foldBelow?: 'sm' | 'md' | 'lg'
  /** Trigger text of a dropdown that has no exposed actions beside it (not compact). */
  menuLabel?: string
}>(), { size: 'sm', compact: false, menuLabel: 'Actions' })

const { allows } = useShellPermissions()

const permitted = computed(() => props.actions.filter(a => allows(a.permission)))
const exposed = computed(() => permitted.value.length === 1 ? permitted.value : permitted.value.filter(a => a.exposed))
const tucked = computed(() => permitted.value.length === 1 ? [] : permitted.value.filter(a => !a.exposed))

const toItem = (a: AppAction): DropdownMenuItem => ({ label: a.label, icon: a.icon, color: a.color, disabled: a.disabled, to: a.to, onSelect: a.onSelect })
const tuckedItems = computed(() => [tucked.value.map(toItem)])
const allItems = computed(() => [permitted.value.map(toItem)])

// Tailwind needs the class names written out in full.
const FOLD = {
  sm: { cluster: 'hidden sm:flex', menu: 'sm:hidden' },
  md: { cluster: 'hidden md:flex', menu: 'md:hidden' },
  lg: { cluster: 'hidden lg:flex', menu: 'lg:hidden' },
} as const
const clusterClass = computed(() => props.foldBelow ? FOLD[props.foldBelow].cluster : 'flex')

function look(a: AppAction, i: number) {
  if (props.compact) return { color: a.color ?? 'neutral', variant: a.variant ?? 'ghost' } as const
  return { color: a.color ?? (i === 0 ? 'primary' : 'neutral'), variant: a.variant ?? (i === 0 ? 'solid' : 'outline') } as const
}
// Compact buttons with an icon drop their label (it stays as tooltip and aria-label).
const showLabel = (a: AppAction) => !(props.compact && a.icon)
</script>

<template>
  <template v-if="permitted.length">
    <div class="items-center gap-2" :class="clusterClass" data-actions="cluster">
      <UButton
        v-for="(action, i) in exposed"
        :key="action.label ?? i"
        :label="showLabel(action) ? action.label : undefined"
        :icon="action.icon"
        :to="action.to"
        v-bind="look(action, i)"
        :disabled="action.disabled"
        :loading="action.loading"
        :size="size"
        :title="showLabel(action) ? undefined : action.label"
        :aria-label="action.label"
        @click="action.onSelect?.()"
      />
      <UDropdownMenu v-if="tucked.length" :items="tuckedItems" :content="{ align: 'end' }">
        <UButton v-if="exposed.length || compact" icon="i-lucide-ellipsis" color="neutral" variant="ghost" :size="size" aria-label="More actions" />
        <UButton v-else :label="menuLabel" trailing-icon="i-lucide-chevron-down" color="neutral" variant="outline" :size="size" />
      </UDropdownMenu>
    </div>

    <UDropdownMenu v-if="foldBelow" :items="allItems" :content="{ align: 'end' }" :class="FOLD[foldBelow].menu">
      <UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" :size="size" aria-label="More actions" data-actions="folded" />
    </UDropdownMenu>
  </template>
</template>
