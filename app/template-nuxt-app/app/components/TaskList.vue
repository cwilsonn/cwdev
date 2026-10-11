<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ListOptions } from '@cw/pkg-ts-core'
import { PRIORITY_LABELS, TASK_STATUSES, type Task } from '#shared/types/domain'

/** Tasks as a list-mode AppTable with a status filter; used by the project workbench. */
const options = defineModel<ListOptions<Task, any>>('options', { required: true })
defineProps<{ data: Task[], total: number, loading?: boolean, error?: string, selectedId?: string | null, showProject?: boolean }>()
const emit = defineEmits<{ select: [Task] }>()

const today = new Date().toISOString().slice(0, 10)

const statusFilter = computed<string[]>({
  get: () => {
    const s = (options.value.filter as { status?: unknown } | undefined)?.status
    return Array.isArray(s) ? (s as string[]) : []
  },
  set: (v) => {
    const { status: _s, ...rest } = (options.value.filter ?? {}) as Record<string, unknown>
    const filter = v.length ? { ...rest, status: v } : rest
    options.value = { ...options.value, page: 1, filter: Object.keys(filter).length ? filter : undefined } as ListOptions<Task, any>
  },
})

const columns: TableColumn<Task>[] = [
  { accessorKey: 'title', header: 'Task', enableSorting: true },
  { accessorKey: 'status', header: 'Status', enableSorting: true },
  { accessorKey: 'priority', header: 'Priority', enableSorting: true },
  { id: 'assignee', header: 'Assignee' },
  { accessorKey: 'due', header: 'Due', enableSorting: true },
]
</script>

<template>
  <div class="min-h-0 flex-1 overflow-auto p-2">
    <AppTable
      v-model:list-options="options"
      :data="data"
      :columns="columns"
      :total="total"
      :loading="loading"
      :error="error"
      row-id="id"
      searchable
      search-placeholder="Search tasks…"
      :meta="{ class: { tr: (row: { original: Task }) => (row.original.id === selectedId ? 'bg-primary/10' : 'cursor-pointer') } }"
      @select="(_e: Event, row: { original: Task }) => emit('select', row.original)"
    >
      <template #toolbar>
        <USelectMenu v-model="statusFilter" :items="[...TASK_STATUSES]" multiple placeholder="Status" class="w-36" data-testid="task-status-filter" />
      </template>
      <template #title-cell="{ row }"><span class="font-medium">{{ row.original.title }}</span></template>
      <template #status-cell="{ row }"><StatusBadge :status="row.original.status" /></template>
      <template #priority-cell="{ row }">{{ PRIORITY_LABELS[row.original.priority] }}</template>
      <template #assignee-cell="{ row }">{{ row.original.assignee?.name ?? '—' }}</template>
      <template #due-cell="{ row }">
        <span :class="row.original.due && row.original.due < today && row.original.status !== 'done' ? 'text-error' : ''">{{ row.original.due ?? '—' }}</span>
      </template>
    </AppTable>
  </div>
</template>
