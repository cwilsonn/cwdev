<script setup lang="ts">
const { shell } = useAppConfig()
</script>

<template>
  <UDashboardGroup :storage-key="shell.storageKey">
    <AppSidebar />
    <slot />
    <AppCommandPalette />
  </UDashboardGroup>
</template>
