<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'

/** Skeleton rows that keep the real columns and headers, shown while a table has nothing to show yet. */
const props = withDefaults(defineProps<{ columns: TableColumn<any>[], rows?: number }>(), { rows: 10 })

const USkeleton = resolveComponent('USkeleton')
const placeholderRows = computed(() => Array.from({ length: props.rows }, (_, i) => ({ _index: i })))
const skeletonColumns = computed<TableColumn<any>[]>(() =>
  hydrationSafeColumns(props.columns).map(col => ({ ...col, cell: () => h(USkeleton, { class: 'h-6 w-full' }) })),
)
</script>

<template>
  <UTable
    :columns="skeletonColumns"
    :data="placeholderRows"
    :ui="{ base: 'table-fixed w-full', th: 'px-4! py-2 text-sm', td: 'px-4! py-2 text-sm' }"
  />
</template>
