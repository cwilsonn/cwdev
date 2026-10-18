<script setup lang="ts">
/** Dashboard stat tile: icon + value + label, optionally linking somewhere. Flat and bordered like `AppSection`. */
defineProps<{
  label: string
  value: string | number
  icon?: string
  to?: string
}>()
</script>

<template>
  <component :is="to ? 'ULink' : 'div'" :to="to" class="flex items-center gap-4 border border-default bg-default p-4" :class="to && 'transition-colors hover:bg-elevated/50'">
    <UIcon v-if="icon" :name="icon" class="size-8 shrink-0 text-primary" />
    <div class="min-w-0">
      <p class="text-2xl font-bold">
        {{ value }}
      </p>
      <p class="truncate text-sm text-muted">
        {{ label }}
      </p>
    </div>
  </component>
</template>
