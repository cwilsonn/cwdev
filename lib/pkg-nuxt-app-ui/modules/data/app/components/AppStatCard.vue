<script setup lang="ts">
/** Dashboard stat tile: icon + value + label, optionally linking somewhere. */
defineProps<{
  label: string
  value: string | number
  icon?: string
  to?: string
}>()
</script>

<template>
  <UCard :ui="{ body: to ? 'p-0' : undefined }">
    <component :is="to ? 'ULink' : 'div'" :to="to" class="flex items-center gap-4" :class="to && 'p-4 sm:p-6'">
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
  </UCard>
</template>
