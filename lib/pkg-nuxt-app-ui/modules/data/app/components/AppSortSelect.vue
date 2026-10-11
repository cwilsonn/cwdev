<script lang="ts">
export interface SortableField { key: string, label: string }
</script>

<script setup lang="ts">
import type { ListOptions } from '@cw/pkg-ts-core'

/** "Sort by [field] [asc/desc]" for card lists and anywhere a table header is not available. Sorts by one field. */
const props = withDefaults(defineProps<{
  sortable: SortableField[]
  label?: string
  disabled?: boolean
}>(), { label: 'Sort by' })

const listOptions = defineModel<ListOptions<any, any>>('listOptions', { required: true })

const items = computed(() => props.sortable.map(f => ({ label: f.label, value: f.key })))
const key = computed(() => Object.keys(listOptions.value.orderBy ?? {})[0] ?? '')
const descending = computed(() => (listOptions.value.orderBy as Record<string, string> | undefined)?.[key.value] === 'desc')

function apply(field: string, desc: boolean) {
  listOptions.value = { ...listOptions.value, page: 1, orderBy: field ? { [field]: desc ? 'desc' : 'asc' } : undefined }
}
</script>

<template>
  <div class="flex items-center gap-2">
    <span v-if="label" class="whitespace-nowrap text-sm text-muted">{{ label }}</span>
    <USelect :model-value="key" :items="items" :disabled="disabled" size="sm" class="w-40" @update:model-value="(k: string) => apply(k, descending)" />
    <UButton
      :icon="descending ? 'i-lucide-arrow-down-wide-narrow' : 'i-lucide-arrow-up-narrow-wide'"
      :aria-label="descending ? 'Sort descending' : 'Sort ascending'"
      :disabled="disabled || !key"
      color="neutral"
      variant="outline"
      size="sm"
      @click="apply(key, !descending)"
    />
  </div>
</template>
