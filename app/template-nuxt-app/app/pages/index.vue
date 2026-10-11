<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { PRIORITY_LABELS, type Task } from '#shared/types/domain'

definePageMeta({ title: 'Dashboard', icon: 'i-lucide-layout-dashboard' })

const projects = useProjects()
const tasks = useTasks()
const today = new Date().toISOString().slice(0, 10)

// Counts are list queries with perPage 1: totalCount carries the number, filters use the shared vocabulary.
const projectCount = projects.getList({ perPage: 1 })
const activeProjects = projects.getList({ perPage: 1, filter: { status: 'active' } })
const openTasks = tasks.getList({ perPage: 1, filter: { status: { NOT_IN: ['done'] } } })
const overdue = tasks.getList({ perPage: 1, filter: { due: { LT: today }, status: { NE: 'done' } } })
const urgent = tasks.getList({ perPage: 1, filter: { priority: { GTE: 4 }, status: { NE: 'done' } } })
const recent = tasks.getList({ perPage: 8, orderBy: { createdAt: 'desc', id: 'desc' } })
const allProjects = projects.getAll()
const projectName = computed(() => new Map((allProjects.data.value ?? []).map(p => [p.id, p.name])))

const columns: TableColumn<Task>[] = [
  { accessorKey: 'title', header: 'Task' },
  { id: 'project', header: 'Project' },
  { accessorKey: 'status', header: 'Status' },
  { accessorKey: 'priority', header: 'Priority' },
  { accessorKey: 'due', header: 'Due' },
]
</script>

<template>
  <AppPageBase :loading="projectCount.isPending.value" :error="projectCount.error.value?.message ?? null">
    <div class="space-y-4 overflow-auto p-2">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="stats">
        <AppStatCard label="Projects" :value="projectCount.data.value?.totalCount ?? 0" icon="i-lucide-folder-kanban" to="/projects" />
        <AppStatCard label="Active projects" :value="activeProjects.data.value?.totalCount ?? 0" icon="i-lucide-activity" to="/projects" />
        <AppStatCard label="Open tasks" :value="openTasks.data.value?.totalCount ?? 0" icon="i-lucide-list-checks" to="/tasks" />
        <AppStatCard label="Overdue" :value="overdue.data.value?.totalCount ?? 0" icon="i-lucide-alarm-clock" to="/tasks" />
        <AppStatCard label="Urgent" :value="urgent.data.value?.totalCount ?? 0" icon="i-lucide-flame" to="/tasks" />
      </div>

      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="font-semibold">Recently created tasks</span>
            <UButton label="All tasks" to="/tasks" variant="link" color="neutral" size="sm" trailing-icon="i-lucide-arrow-right" />
          </div>
        </template>
        <AppTable :data="recent.data.value?.items ?? []" :columns="columns" :loading="recent.isPending.value" row-id="id" :striped="false">
          <template #project-cell="{ row }">
            <NuxtLink :to="`/projects/${row.original.projectId}`" class="hover:underline">{{ projectName.get(row.original.projectId) ?? row.original.projectId }}</NuxtLink>
          </template>
          <template #status-cell="{ row }"><StatusBadge :status="row.original.status" /></template>
          <template #priority-cell="{ row }">{{ PRIORITY_LABELS[row.original.priority] }}</template>
          <template #due-cell="{ row }"><span :class="row.original.due && row.original.due < today && row.original.status !== 'done' ? 'text-error' : ''">{{ row.original.due ?? '—' }}</span></template>
        </AppTable>
      </UCard>
    </div>
  </AppPageBase>
</template>
