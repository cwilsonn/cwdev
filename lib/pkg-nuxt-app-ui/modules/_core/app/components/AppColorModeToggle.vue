<script setup lang="ts">
/**
 * Light/dark toggle. Both icons are rendered and switched with the `dark` class that @nuxt/ui's
 * color-mode script puts on <html> before hydration, so server and client markup are identical
 * (an icon chosen from `useColorMode().value` mismatches: the server cannot know the preference).
 */
const { toggle } = useColorModeToggle()
</script>

<template>
  <UButton color="neutral" variant="ghost" size="sm" aria-label="Toggle color mode" @click="toggle">
    <UIcon name="i-lucide-sun" class="size-4 shrink-0 dark:hidden" />
    <UIcon name="i-lucide-moon" class="hidden size-4 shrink-0 dark:block" />
  </UButton>
</template>
