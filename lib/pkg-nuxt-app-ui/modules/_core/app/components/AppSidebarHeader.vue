<script setup lang="ts">
defineProps<{ isCollapsed: boolean }>()

const { brand } = useAppConfig()
</script>

<template>
  <NuxtLink :to="brand.to ?? '/'" class="flex items-center gap-2 px-1">
    <UIcon v-if="brand.icon" :name="brand.icon" class="size-6 shrink-0 text-primary" />
    <span v-if="!isCollapsed" class="text-lg font-bold truncate">{{ brand.name }}</span>
  </NuxtLink>
</template>
