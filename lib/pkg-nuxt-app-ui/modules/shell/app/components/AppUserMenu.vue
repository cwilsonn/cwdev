<script setup lang="ts">
/**
 * Slot for the signed-in user's menu in the sidebar footer. Renders nothing by default so the shell
 * works without auth; an auth layer listed earlier in `extends` overrides this component.
 */
defineProps<{ collapsed?: boolean }>()
</script>

<template>
  <slot />
</template>
