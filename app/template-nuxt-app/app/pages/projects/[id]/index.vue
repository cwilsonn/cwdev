<script setup lang="ts">
import type { Task } from '#shared/types/domain'

// One page instance per project, so every query below can read the id once.
definePageMeta({ key: route => `project-${route.params.id}` })

const id = String(useRoute().params.id)

const projects = useProjects()
const tasks = useTasks()
const project = projects.getOne(id)
useHead(() => ({ title: project.data.value?.name }))

const options = useRouteListOptions<Task>({ page: 1, perPage: 12, orderBy: { due: 'asc' } })
const list = tasks.getList({ ...options.value, filter: { ...(options.value.filter as object), projectId: id } })
watch(options, (v) => { list.options.value = { ...v, filter: { ...(v.filter as object), projectId: id } } }, { deep: true, immediate: true })
const openTasks = tasks.getList({ perPage: 1, filter: { projectId: id, status: { NE: 'done' } } })

const tabs = useProjectTabs(id, () => openTasks.data.value?.totalCount)

// ---- the open task (URL: ?task=<id> or ?new=1) ----------------------------------------------------------------
const detail = useDetailSelection<Task>({ param: 'task', load: taskId => tasks.getOne(taskId) })
</script>

<template>
  <AppPageBase
    flush
    :breadcrumb="[{ label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' }, { label: project.data.value?.name ?? '…' }]"
    back-to="/projects"
    :tabs="tabs"
    :detail-open="detail.open.value"
    :detail-title="detail.creating.value ? 'New task' : 'Task'"
    :detail-to="detail.selectedId.value ? `/projects/${id}/tasks/${detail.selectedId.value}` : undefined"
    :actions="[{ label: 'New task', icon: 'i-lucide-plus', permission: { domain: 'tasks', operation: 'create' }, onSelect: detail.startNew }]"
    :loading="project.isPending.value"
    :error="project.isSuccess.value && !project.data.value ? 'Project not found' : (project.error.value?.message ?? null)"
    @close-detail="detail.close"
  >
    <!-- Overriding the slot: extra content next to the default cluster. -->
    <template #actions="{ actions }">
      <BadgeStatus v-if="project.data.value" :status="project.data.value.status" />
      <AppActions :actions="actions" fold-below="md" />
    </template>

    <div class="min-w-0 flex-1 overflow-auto p-4 sm:p-6">
      <TableTask v-model:options="options" :data="list.data.value?.items ?? []" :total="list.data.value?.totalCount ?? 0" :loading="list.isPending.value" :error="list.error.value?.message" :selected-id="detail.selectedId.value" @select="detail.select" />
    </div>

    <template #detail>
      <FormTaskEdit v-if="detail.shown.value" bare :key="detail.shownKey.value!" :task="detail.shown.value.record" :project-id="id" @saved="detail.close" @deleted="detail.close" @close="detail.close" />
    </template>
  </AppPageBase>
</template>
