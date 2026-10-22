<script setup lang="ts">
// A page may pick its own layout (the auth pages use `auth`); the dashboard shell is the default.
const route = useRoute()
const layout = computed(() => route.meta.layout || 'dashboard')
// Registered by the authn layer in the server profile; the local profile has no sign-in, so there is none.
const userMenu = useNuxtApp().$authUserMenu as Component | undefined
</script>

<template>
  <UApp>
    <NuxtLayout :name="layout">
      <template v-if="userMenu" #sidebar-footer="{ collapsed }">
        <component :is="userMenu" :collapsed="collapsed" />
        <AppSidebarFooter :collapsed="collapsed" />
      </template>
      <NuxtPage />
      <PaletteData v-if="layout === 'dashboard'" />
    </NuxtLayout>
  </UApp>
</template>
