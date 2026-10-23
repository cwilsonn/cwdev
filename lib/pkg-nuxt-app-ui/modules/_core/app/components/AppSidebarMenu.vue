<script setup lang="ts">
defineProps<{ collapsed: boolean }>()

const { links } = useNavigation()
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
        <div class="ms-auto me-0 inline-flex gap-x-1">
          <UKbd :ui="{ base: 'p-0!' }">⌘</UKbd>
          <UKbd :ui="{ base: 'p-0!' }">K</UKbd>
        </div>
      </template>
    </UButton>
    <hr class="border-default">
    <UNavigationMenu :items="links" :collapsed="collapsed" orientation="vertical" tooltip popover />
  </div>
</template>
