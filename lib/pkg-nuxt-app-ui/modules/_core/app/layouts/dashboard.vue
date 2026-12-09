<script setup lang="ts">
const route = useRoute()
useHead(() => ({ title: route.meta.title as string | undefined }))

// An authentication layer registers its menu as `$authUserMenu` (like `$permissions`); without one there is none.
// A page or app that passes its own `#sidebar-footer` replaces this fallback entirely.
const userMenu = useNuxtApp().$authUserMenu as Component | undefined
</script>

<template>
  <AppDashboard>
    <template v-if="$slots['sidebar-header']" #sidebar-header="slotProps"><slot name="sidebar-header" v-bind="slotProps" /></template>
    <template v-if="$slots.sidebar" #sidebar="slotProps"><slot name="sidebar" v-bind="slotProps" /></template>
    <template v-if="$slots['sidebar-footer'] || userMenu" #sidebar-footer="slotProps">
      <slot name="sidebar-footer" v-bind="slotProps">
        <component :is="userMenu" :collapsed="slotProps.collapsed" />
        <AppSidebarFooter :collapsed="slotProps.collapsed" />
      </slot>
    </template>
    <slot />
  </AppDashboard>
</template>
