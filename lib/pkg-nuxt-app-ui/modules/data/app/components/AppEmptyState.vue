<script setup lang="ts">
/** Empty-state placeholder (wraps UEmpty, naked variant). Used by AppTable and list pages; the default slot holds actions. */
defineProps<{
  icon?: string
  title?: string
  description?: string
}>()
</script>

<template>
  <UEmpty
    :icon="icon ?? 'i-lucide-inbox'"
    :title="title ?? 'No data'"
    :description="description"
    variant="naked"
    size="sm"
  >
    <template v-if="$slots.default" #actions>
      <slot />
    </template>
  </UEmpty>
</template>
