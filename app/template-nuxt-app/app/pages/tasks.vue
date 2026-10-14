<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ListOptions } from '@cw/pkg-ts-core'
import { PRIORITY_LABELS, TASK_STATUSES, type Task } from '#shared/types/domain'

definePageMeta({ title: 'Tasks', icon: 'i-lucide-list-checks' })

const tasks = useTasks()
const projects = useProjects()
const toast = useToast()
const { askDelete } = useTaskActions()
const today = new Date().toISOString().slice(0, 10)

// Search, sort and page live in the URL (and so in the query); the status select writes the simple `filter` map.
const options = useRouteListOptions<Task>({ page: 1, perPage: 12, orderBy: { due: 'asc' } })
const list = tasks.getList(options.value)
watch(options, (v) => { list.options.value = v }, { deep: true, immediate: true })

const statusFilter = computed<Task['status'][]>({
  get: () => {
    const s = (options.value.filter as { status?: unknown } | undefined)?.status
    return Array.isArray(s) ? (s as Task['status'][]) : []
  },
  set: (v) => { options.value = { ...options.value, page: 1, filter: v.length ? { status: v } : undefined } as ListOptions<Task, any> },
})

const projectList = projects.getAll({ orderBy: { name: 'asc' } })
const projectName = computed(() => new Map((projectList.data.value ?? []).map(p => [p.id, p.name])))

// ---- row actions: edit in a modal, delete behind a confirm ---------------------------------------
const editing = ref<Task | null>(null)
const editOpen = computed({ get: () => !!editing.value, set: (v) => { if (!v) editing.value = null } })
const rowActions = (t: Task) => [
  { label: 'Edit', icon: 'i-lucide-pencil', exposed: true, onSelect: () => { editing.value = t } },
  { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => { void askDelete(t) } },
]

async function copyLink() {
  await navigator.clipboard?.writeText(location.href)
  toast.add({ title: 'Link copied', description: 'This view (search, filter, sort, page) is in the URL.' })
}

const columns: TableColumn<Task>[] = [
  { accessorKey: 'title', header: 'Task', enableSorting: true },
  { id: 'project', header: 'Project' },
  { accessorKey: 'status', header: 'Status', enableSorting: true },
  { accessorKey: 'priority', header: 'Priority', enableSorting: true },
  { id: 'assignee', header: 'Assignee' },
  { accessorKey: 'due', header: 'Due', enableSorting: true },
  { id: 'actions', header: '' },
]
</script>

<template>
  <AppPageBase :actions="[{ label: 'Copy link', icon: 'i-lucide-link', color: 'neutral', variant: 'outline', onSelect: copyLink }]">
    <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-2">
      <AppTable
        v-model:list-options="options"
        :data="list.data.value?.items ?? []"
        :columns="columns"
        :total="list.data.value?.totalCount ?? 0"
        :loading="list.isPending.value"
        :error="list.error.value?.message"
        row-id="id"
        searchable
        search-placeholder="Search title or notes…"
        bordered
        rounded
      >
        <template #toolbar>
          <USelectMenu v-model="statusFilter" :items="[...TASK_STATUSES]" multiple placeholder="Status" class="w-40" data-testid="task-status-filter" />
        </template>
        <template #title-cell="{ row }">
          <NuxtLink :to="`/projects/${row.original.projectId}?task=${row.original.id}`" class="font-medium hover:underline">{{ row.original.title }}</NuxtLink>
        </template>
        <template #project-cell="{ row }">{{ projectName.get(row.original.projectId) ?? row.original.projectId }}</template>
        <template #status-cell="{ row }"><StatusBadge :status="row.original.status" /></template>
        <template #priority-cell="{ row }">{{ PRIORITY_LABELS[row.original.priority] }}</template>
        <template #assignee-cell="{ row }">{{ row.original.assignee ? `${row.original.assignee.name} · ${row.original.assignee.team}` : '—' }}</template>
        <template #due-cell="{ row }">
          <span :class="row.original.due && row.original.due < today && row.original.status !== 'done' ? 'text-error' : ''">{{ row.original.due ?? '—' }}</span>
        </template>
        <template #actions-cell="{ row }"><AppActions :actions="rowActions(row.original)" compact size="xs" /></template>
      </AppTable>
    </div>

    <UModal v-model:open="editOpen" title="Edit task" description="Changes are saved to the task list.">
      <template #body>
        <TaskEditor v-if="editing" :key="editing.id" :task="editing" :project-id="editing.projectId" bare @saved="editing = null" @deleted="editing = null" />
      </template>
    </UModal>
  </AppPageBase>
</template>
