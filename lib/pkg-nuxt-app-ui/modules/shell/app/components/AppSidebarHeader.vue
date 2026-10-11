<script setup lang="ts">
defineProps<{ isCollapsed: boolean }>()

const { shell } = useAppConfig()
const name = computed(() => shell.brand.name ?? shell.appName)
</script>

<template>
  <NuxtLink :to="shell.brand.to ?? '/'" class="flex items-center gap-2 px-1">
    <UIcon v-if="shell.brand.icon" :name="shell.brand.icon" class="size-6 shrink-0 text-primary" />
    <span v-if="!isCollapsed" class="text-lg font-bold truncate">{{ name }}</span>
  </NuxtLink>
</template>
