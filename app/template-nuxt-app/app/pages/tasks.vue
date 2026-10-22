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

// ---- the open task (URL: ?task=<id>); a row click opens it in the detail pane ---------------------------------
const detail = useDetailSelection<Task>({ param: 'task', load: id => tasks.getOne(id) })
const open = computed(() => detail.shown.value?.record ?? null)
const fullPage = (t: Task) => `/projects/${t.projectId}/tasks/${t.id}`
const rowActions = (t: Task) => [
  { label: 'Open', icon: 'i-lucide-arrow-up-right', to: fullPage(t) },
  { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, permission: { domain: 'tasks', operation: 'delete' }, onSelect: async () => { if (await askDelete(t) && detail.selectedId.value === t.id) detail.close() } },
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
  <AppPageBase
    flush
    :actions="[{ label: 'Copy link', icon: 'i-lucide-link', color: 'neutral', variant: 'outline', onSelect: copyLink }]"
    :detail-open="detail.open.value"
    detail-title="Task"
    :detail-to="detail.selectedId.value && open?.id === detail.selectedId.value ? fullPage(open) : undefined"
    @close-detail="detail.close"
  >
    <div class="min-w-0 flex-1 overflow-auto p-4 sm:p-6">
      <AppTable
        v-model:list-options="options"
        :data="list.data.value?.items ?? []"
        :columns="columns"
        :total="list.data.value?.totalCount ?? 0"
        :loading="list.isPending.value"
        :error="list.error.value?.message"
        row-id="id"
        :selected-row-id="detail.selectedId.value"
        searchable
        search-placeholder="Search title or notes…"
        bordered
        @select="(_e: Event, row: { original: Task }) => detail.select(row.original)"
      >
        <template #toolbar>
          <USelectMenu v-model="statusFilter" :items="[...TASK_STATUSES]" multiple placeholder="Status" class="w-40" data-testid="task-status-filter" />
        </template>
        <template #title-cell="{ row }">
          <NuxtLink :to="fullPage(row.original)" class="font-medium hover:underline">{{ row.original.title }}</NuxtLink>
        </template>
        <template #project-cell="{ row }">{{ projectName.get(row.original.projectId) ?? row.original.projectId }}</template>
        <template #status-cell="{ row }"><BadgeStatus :status="row.original.status" /></template>
        <template #priority-cell="{ row }">{{ PRIORITY_LABELS[row.original.priority] }}</template>
        <template #assignee-cell="{ row }">{{ row.original.assignee ? `${row.original.assignee.name} · ${row.original.assignee.team}` : '—' }}</template>
        <template #due-cell="{ row }">
          <span :class="row.original.due && row.original.due < today && row.original.status !== 'done' ? 'text-error' : ''">{{ row.original.due ?? '—' }}</span>
        </template>
        <template #actions-cell="{ row }"><AppActions :actions="rowActions(row.original)" compact size="xs" /></template>
      </AppTable>
    </div>

    <template #detail>
      <FormTaskEdit v-if="open" :key="detail.shownKey.value!" :task="open" :project-id="open.projectId" bare @saved="detail.close" @deleted="detail.close" @close="detail.close" />
    </template>
  </AppPageBase>
</template>
