<script setup lang="ts">
const { navigation } = useAppConfig()
const { collapsed, open, toggle } = useSidebarState()

defineShortcuts({ meta_b: toggle })
</script>

<template>
  <UDashboardSidebar
    v-model:open="open"
    v-model:collapsed="collapsed"
    collapsible
    role="banner"
    aria-label="Sidebar"
    :resizable="navigation.sidebar.resizable"
    :ui="{
      root: 'bg-muted',
      header: 'border-b border-default',
      footer: ['border-t border-default', collapsed ? 'flex-col! items-center!' : ''],
    }"
  >
    <template #header="{ collapsed: isCollapsed }">
      <slot name="header" :collapsed="isCollapsed">
        <AppSidebarHeader :is-collapsed="isCollapsed" />
      </slot>
    </template>

    <template #default="{ collapsed: isCollapsed }">
      <slot :collapsed="isCollapsed">
        <AppSidebarMenu :collapsed="isCollapsed" />
      </slot>
    </template>

    <template #footer="{ collapsed: isCollapsed }">
      <slot name="footer" :collapsed="isCollapsed">
        <AppSidebarFooter :collapsed="isCollapsed" />
      </slot>
    </template>
  </UDashboardSidebar>
</template>
