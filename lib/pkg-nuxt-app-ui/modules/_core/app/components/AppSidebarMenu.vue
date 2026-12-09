<script setup lang="ts">
import type { NavigationItem } from '../types/navigation'

const props = defineProps<{
  collapsed: boolean
  /** Navigation to show instead of `app.config` `navigation.items`, e.g. one the app fetches (projects, resources). */
  items?: NavigationItem[]
}>()

const { links } = useNavigation(() => props.items)
const { callHook } = useNuxtApp()

function openSearch() {
  callHook('dashboard:search:toggle' as any)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <UTooltip v-if="collapsed" text="Search" :content="{ side: 'right' }">
      <UButton icon="i-lucide-search" color="neutral" variant="outline" size="sm" aria-label="Search" @click="openSearch" />
    </UTooltip>
    <UButton v-else label="Search" icon="i-lucide-search" color="neutral" variant="outline" size="sm" @click="openSearch">
      <template #trailing>
        <div class="ms-auto me-0 inline-flex gap-x-1" aria-hidden="true">
          <UKbd :ui="{ base: 'p-0!' }">⌘</UKbd>
          <UKbd :ui="{ base: 'p-0!' }">K</UKbd>
        </div>
      </template>
    </UButton>
    <hr class="border-default">
    <UNavigationMenu aria-label="Main" :items="links" :collapsed="collapsed" orientation="vertical" tooltip popover />
  </div>
</template>
