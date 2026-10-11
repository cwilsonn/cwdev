<script setup lang="ts">
defineProps<{ collapsed?: boolean }>()
</script>

<template>
  <template v-if="!collapsed">
    <AppUserMenu :collapsed="false" />
    <AppColorModeToggle class="ms-auto shrink-0" />
  </template>
  <template v-else>
    <AppUserMenu :collapsed="true" />
    <UTooltip text="Color mode" :content="{ side: 'right' }">
      <AppColorModeToggle />
    </UTooltip>
  </template>
</template>
