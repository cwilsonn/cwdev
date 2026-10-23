<script setup lang="ts">
/** One row of an `AppPropertyList`: a muted label and its value (the default slot, or `value`). */
defineProps<{
  label: string
  value?: string | number | null
}>()
</script>

<template>
  <div class="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
    <dt class="shrink-0 text-muted">
      {{ label }}
    </dt>
    <dd class="min-w-0 truncate text-right">
      <slot>{{ value ?? '—' }}</slot>
    </dd>
  </div>
</template>
