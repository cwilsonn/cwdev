<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ListOptions } from '@cw/pkg-ts-core'
import { PROJECT_STATUSES, type Project } from '~/types/domain'

definePageMeta({ title: 'Projects', icon: 'i-lucide-folder-kanban' })

const projects = useProjects()
const tasks = useTasks()
const typeToConfirm = useTypeToConfirm()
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

// ---- create / edit / delete -------------------------------------------------------------------
const formOpen = ref(false)
const editing = ref<Project | null>(null)
const openForm = (p: Project | null) => { editing.value = p; formOpen.value = true }

const { $entities } = useNuxtApp()
const removeWithToast = useWithToast(async (p: Project) => {
  // The project's tasks go with it.
  const own = await $entities.tasks.list({ filter: { projectId: p.id }, perPage: 500 })
  await Promise.all(own.items.map(t => $entities.tasks.remove(t.id)))
  await projects.deleteAsync(p.id)
  await tasks.refetch()
}, 'Project deleted', 'Could not delete the project')

async function askDelete(p: Project) {
  if (await typeToConfirm({ expected: p.name, noun: 'project', message: 'Its tasks are deleted with it.' })) await removeWithToast(p)
}

const columns: TableColumn<Project>[] = [
  { accessorKey: 'name', header: 'Name', enableSorting: true },
  { accessorKey: 'status', header: 'Status', enableSorting: true },
  { accessorKey: 'owner', header: 'Owner', enableSorting: true },
  { accessorKey: 'due', header: 'Due', enableSorting: true },
  { id: 'open', header: 'Open tasks' },
  { id: 'actions', header: '' },
]
const rowMenu = (p: Project) => [[
  { label: 'Open', icon: 'i-lucide-arrow-up-right', to: `/projects/${p.id}` },
  { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openForm(p) },
], [{ label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => askDelete(p) }]]
</script>

<template>
  <AppPageBase :actions="[{ label: 'New project', icon: 'i-lucide-plus', onSelect: () => openForm(null) }]">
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
        search-placeholder="Search name or owner…"
        bordered
        rounded
      >
        <template #toolbar>
          <USelectMenu v-model="statusFilter" :items="[...PROJECT_STATUSES]" multiple placeholder="Status" class="w-40" data-testid="status-filter" />
          <USwitch v-model="overdueOnly" label="Overdue only" data-testid="overdue-switch" />
        </template>
        <template #name-cell="{ row }">
          <NuxtLink :to="`/projects/${row.original.id}`" class="font-medium hover:underline">{{ row.original.name }}</NuxtLink>
        </template>
        <template #status-cell="{ row }"><StatusBadge :status="row.original.status" /></template>
        <template #due-cell="{ row }"><span :class="row.original.due && row.original.due < today && row.original.status !== 'done' ? 'text-error' : ''">{{ row.original.due ?? '—' }}</span></template>
        <template #open-cell="{ row }">{{ openCount.get(row.original.id) ?? 0 }}</template>
        <template #actions-cell="{ row }">
          <UDropdownMenu :items="rowMenu(row.original)" :content="{ align: 'end' }">
            <UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" size="xs" aria-label="Row actions" />
          </UDropdownMenu>
        </template>
      </AppTable>
    </div>

    <ProjectFormModal v-model:open="formOpen" :project="editing" />
  </AppPageBase>
</template>
