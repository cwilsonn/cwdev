<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { normalizeOperator, type FilterGroup, type FilterRule } from '@cw/pkg-ts-core'
import { PEOPLE, PRIORITIES, PRIORITY_LABELS, TASK_STATUSES, type Task } from '#shared/types/domain'
import type { FilterField } from '~/utils/filterFields'

definePageMeta({ title: 'Rich filters', icon: 'i-lucide-list-filter' })

const tasks = useTasks()
const projects = useProjects()
const toast = useToast()
const today = new Date().toISOString().slice(0, 10)

// Rule values travel through the URL as strings; priority is the one numeric field.
const coerceFilter = (field: string, value: string | null | string[]) =>
  field === 'priority' ? (Array.isArray(value) ? value.map(Number) : value === null ? null : Number(value)) : value

// An empty "is any of" list does not survive a URL round trip (qs drops empty arrays and the rule comes back with a
// null value, which would then match unassigned rows). Treat a missing value on a list operator as the empty list.
const normalizeRule = <E extends FilterGroup | FilterRule>(e: E): E => {
  if ('field' in e) return ['IN', 'NOT_IN'].includes(normalizeOperator(String(e.operator)) ?? '') && (e.value === null || e.value === undefined) ? { ...e, value: [] } : e
  return { ...e, ...(e.AND ? { AND: e.AND.map(normalizeRule) } : {}), ...(e.OR ? { OR: e.OR.map(normalizeRule) } : {}) } as E
}
const options = useRouteListOptions<Task>({ page: 1, perPage: 12, orderBy: { due: 'asc' } }, { coerceFilter })
const list = tasks.getList(options.value)
watch(options, (v) => { list.options.value = { ...v, where: v.where ? normalizeRule(v.where as FilterGroup) : undefined } }, { deep: true, immediate: true })

const projectList = projects.getAll({ orderBy: { name: 'asc' } })
const projectName = computed(() => new Map((projectList.data.value ?? []).map(p => [p.id, p.name])))

const fields = computed<FilterField[]>(() => [
  { key: 'title', label: 'Title', type: 'text' },
  { key: 'status', label: 'Status', type: 'enum', options: TASK_STATUSES.map(s => ({ label: s, value: s })) },
  { key: 'priority', label: 'Priority', type: 'number', options: PRIORITIES.map(p => ({ label: PRIORITY_LABELS[p]!, value: p })) },
  { key: 'assignee.name', label: 'Assignee', type: 'enum', options: PEOPLE.map(p => ({ label: p.name, value: p.name })) },
  { key: 'assignee.team', label: 'Team', type: 'enum', options: [...new Set(PEOPLE.map(p => p.team))].map(t => ({ label: t, value: t })) },
  { key: 'due', label: 'Due date', type: 'date' },
  { key: 'projectId', label: 'Project', type: 'enum', options: (projectList.data.value ?? []).map(p => ({ label: p.name, value: p.id })) },
  { key: 'notes', label: 'Notes', type: 'text' },
])

// The builder edits `where`; the table owns sort/page/keyword. Both live in `options`.
const where = computed({
  get: () => (options.value.where ? normalizeRule(options.value.where as FilterGroup) : undefined),
  set: (v) => { options.value = { ...options.value, page: 1, where: v } },
})


const presets: { label: string, icon: string, where: FilterGroup }[] = [
  { label: 'Overdue', icon: 'i-lucide-alarm-clock', where: { AND: [{ field: 'due', operator: 'LT', value: today }, { field: 'status', operator: 'NE', value: 'done' }] } },
  { label: 'Urgent & open', icon: 'i-lucide-flame', where: { AND: [{ field: 'priority', operator: 'GTE', value: 4 }, { field: 'status', operator: 'NE', value: 'done' }] } },
  { label: 'Unassigned', icon: 'i-lucide-user-x', where: { AND: [{ field: 'assignee.name', operator: 'IS', value: null }] } },
  { label: 'Design or infra team', icon: 'i-lucide-users', where: { OR: [{ field: 'assignee.team', operator: 'EQ', value: 'design' }, { field: 'assignee.team', operator: 'EQ', value: 'infra' }] } },
  { label: 'Blocked on a decision', icon: 'i-lucide-help-circle', where: { AND: [{ field: 'notes', operator: 'CONTAINS', value: 'decision' }] } },
]

const applyPreset = (p: (typeof presets)[number]) => { options.value = { ...options.value, page: 1, keyword: null, where: p.where } }
const clearAll = () => { options.value = { page: 1, perPage: 12, orderBy: { due: 'asc' } } }
async function copyLink() {
  await navigator.clipboard?.writeText(location.href)
  toast.add({ title: 'Link copied', description: 'This view (filters, sort, page) is in the URL.' })
}

const columns: TableColumn<Task>[] = [
  { accessorKey: 'title', header: 'Task', enableSorting: true },
  { id: 'project', header: 'Project' },
  { accessorKey: 'status', header: 'Status', enableSorting: true },
  { accessorKey: 'priority', header: 'Priority', enableSorting: true },
  { id: 'assignee', header: 'Assignee' },
  { accessorKey: 'due', header: 'Due', enableSorting: true },
]
</script>

<template>
  <AppPageBase :actions="[{ label: 'Copy link', icon: 'i-lucide-link', color: 'neutral', variant: 'outline', onSelect: copyLink }]">
    <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-2">
      <UCard :ui="{ body: 'space-y-3' }">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm text-muted">Views</span>
          <UButton v-for="p in presets" :key="p.label" :label="p.label" :icon="p.icon" size="xs" color="neutral" variant="subtle" :data-preset="p.label" @click="applyPreset(p)" />
          <UButton label="Clear" icon="i-lucide-eraser" size="xs" color="neutral" variant="ghost" data-testid="clear-all" @click="clearAll" />
        </div>
        <TaskFilterBuilder v-model:where="where" :fields="fields" />
      </UCard>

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
      </AppTable>
    </div>
  </AppPageBase>
</template>
