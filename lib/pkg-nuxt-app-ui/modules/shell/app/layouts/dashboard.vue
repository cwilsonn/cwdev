<script setup lang="ts">
const route = useRoute()
useHead(() => ({ title: route.meta.title as string | undefined }))
</script>

<template>
  <AppShell>
    <template v-if="$slots['sidebar-header']" #sidebar-header="slotProps"><slot name="sidebar-header" v-bind="slotProps" /></template>
    <template v-if="$slots.sidebar" #sidebar="slotProps"><slot name="sidebar" v-bind="slotProps" /></template>
    <template v-if="$slots['sidebar-footer']" #sidebar-footer="slotProps"><slot name="sidebar-footer" v-bind="slotProps" /></template>
    <slot />
  </AppShell>
</template>
