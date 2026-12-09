<script setup lang="ts">
defineProps<{ collapsed?: boolean }>()
</script>

<template>
  <AppColorModeToggle v-if="!collapsed" class="ms-auto shrink-0" />
  <UTooltip v-else text="Color mode" :content="{ side: 'right' }">
    <AppColorModeToggle />
  </UTooltip>
</template>
