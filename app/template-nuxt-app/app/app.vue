<script setup lang="ts">
// A page may pick its own layout (the auth pages use `auth`); the dashboard layout is the default.
const route = useRoute()
const layout = computed(() => route.meta.layout || 'dashboard')
</script>

<template>
  <UApp>
    <NuxtLayout :name="layout">
      <NuxtPage />
      <PaletteData v-if="layout === 'dashboard'" />
    </NuxtLayout>
  </UApp>
</template>
