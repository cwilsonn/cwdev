<script setup lang="ts">
const { shell } = useAppConfig()
</script>

<template>
  <UDashboardGroup :storage-key="shell.storageKey">
    <!-- The sidebar's own slots, forwarded so an app fills them from its layout (or app.vue) instead of overriding components. -->
    <AppSidebar>
      <template v-if="$slots['sidebar-header']" #header="slotProps"><slot name="sidebar-header" v-bind="slotProps" /></template>
      <template v-if="$slots.sidebar" #default="slotProps"><slot name="sidebar" v-bind="slotProps" /></template>
      <template v-if="$slots['sidebar-footer']" #footer="slotProps"><slot name="sidebar-footer" v-bind="slotProps" /></template>
    </AppSidebar>
    <slot />
    <AppCommandPalette />
  </UDashboardGroup>
</template>
