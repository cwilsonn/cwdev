<script setup lang="ts">
defineProps<{ isCollapsed: boolean }>()

const { brand } = useAppConfig()
</script>

<template>
  <NuxtLink :to="brand.to ?? '/'" :class="['flex items-center gap-2 px-1', brand.ui?.root]">
    <UIcon v-if="brand.icon" :name="brand.icon" :class="['size-6 shrink-0 text-primary', brand.ui?.icon]" />
    <!-- Collapsed, the name stays for screen readers: it is the link's only text. -->
    <span :class="isCollapsed ? 'sr-only' : ['text-lg font-bold truncate', brand.ui?.name]">{{ brand.name }}</span>
  </NuxtLink>
</template>
