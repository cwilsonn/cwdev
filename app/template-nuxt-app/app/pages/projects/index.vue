<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ListOptions } from '@cw/pkg-ts-core'
import { PROJECT_STATUSES, type Project } from '#shared/types/domain'

definePageMeta({ title: 'Projects', icon: 'i-lucide-folder-kanban' })

const projects = useProjects()
const tasks = useTasks()
const today = new Date().toISOString().slice(0, 10)

const options = useRouteListOptions<Project>({ page: 1, perPage: 10, orderBy: { name: 'asc' } })
const list = projects.getList(options.value)
// the route-synced options drive the query
watch(options, (v) => { list.options.value = v }, { deep: true, immediate: true })

// ---- filters (derived from, and written back to, the options) -------------------------------
const statusFilter = computed<string[]>({
  get: () => {
    const s = (options.value.filter as { status?: unknown } | undefined)?.status
    return Array.isArray(s) ? (s as string[]) : s ? [String(s)] : []
  },
  set: (v) => setFilter({ status: v.length ? v : undefined }),
})
// "Overdue" is a rule group so it stays independent of the status selector: due before today AND not done.
const overdueOnly = computed({
  get: () => !!options.value.where,
  set: (on) => {
    options.value = {
      ...options.value,
      page: 1,
      where: on ? { AND: [{ field: 'due', operator: '<', value: today }, { field: 'status', operator: '!=', value: 'done' }] } : undefined,
    }
  },
})
function setFilter(patch: Record<string, unknown>) {
  const next = { ...(options.value.filter as Record<string, unknown> | undefined), ...patch }
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]
  options.value = { ...options.value, page: 1, filter: Object.keys(next).length ? next : undefined } as ListOptions<Project, any>
}

// ---- open task counts per project ------------------------------------------------------------
const openTasks = tasks.getAll({ filter: { status: { NE: 'done' } } })
const openCount = computed(() => {
  const counts = new Map<string, number>()
  for (const t of openTasks.data.value ?? []) counts.set(t.projectId, (counts.get(t.projectId) ?? 0) + 1)
  return counts
})

// ---- the open project (URL: ?project=<id> or ?new=1; "New project" in the command palette arrives as ?new=1) --
const detail = useDetailSelection<Project>({ param: 'project', load: id => projects.getOne(id) })
const { askDelete } = useProjectActions()

const columns: TableColumn<Project>[] = [
  { accessorKey: 'name', header: 'Name', enableSorting: true },
  { accessorKey: 'status', header: 'Status', enableSorting: true },
  { accessorKey: 'owner', header: 'Owner', enableSorting: true },
  { accessorKey: 'due', header: 'Due', enableSorting: true },
  { id: 'open', header: 'Open tasks' },
  { id: 'actions', header: '' },
]
const rowActions = (p: Project) => [
  { label: 'Edit', icon: 'i-lucide-pencil', exposed: true, permission: { domain: 'projects', operation: 'edit' }, onSelect: () => detail.select(p) },
  { label: 'Open', icon: 'i-lucide-arrow-up-right', to: `/projects/${p.id}` },
  { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, permission: { domain: 'projects', operation: 'delete' }, onSelect: async () => { if (await askDelete(p) && detail.selectedId.value === p.id) detail.close() } },
]
</script>

<template>
  <AppPageBase
    flush
    :actions="[{ label: 'New project', icon: 'i-lucide-plus', permission: { domain: 'projects', operation: 'create' }, onSelect: detail.startNew }]"
    :detail-open="detail.open.value"
    :detail-title="detail.creating.value ? 'New project' : 'Project'"
    :detail-to="detail.selectedId.value ? `/projects/${detail.selectedId.value}` : undefined"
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
        search-placeholder="Search name or owner…"
        bordered
        @select="(_e: Event, row: { original: Project }) => navigateTo(`/projects/${row.original.id}`)"
      >
        <template #toolbar>
          <USelectMenu v-model="statusFilter" :items="[...PROJECT_STATUSES]" multiple placeholder="Status" class="w-40" data-testid="status-filter" />
          <USwitch v-model="overdueOnly" label="Overdue only" data-testid="overdue-switch" />
        </template>
        <template #name-cell="{ row }">
          <NuxtLink :to="`/projects/${row.original.id}`" class="font-medium hover:underline">{{ row.original.name }}</NuxtLink>
        </template>
        <template #status-cell="{ row }"><BadgeStatus :status="row.original.status" /></template>
        <template #due-cell="{ row }"><span :class="row.original.due && row.original.due < today && row.original.status !== 'done' ? 'text-error' : ''">{{ row.original.due ?? '—' }}</span></template>
        <template #open-cell="{ row }">{{ openCount.get(row.original.id) ?? 0 }}</template>
        <template #actions-cell="{ row }">
          <AppActions :actions="rowActions(row.original)" compact size="xs" />
        </template>
      </AppTable>
    </div>

    <template #detail>
      <FormProjectEdit v-if="detail.shown.value" :key="detail.shownKey.value!" :project="detail.shown.value.record" @saved="detail.close" @deleted="detail.close" />
    </template>
  </AppPageBase>
</template>
