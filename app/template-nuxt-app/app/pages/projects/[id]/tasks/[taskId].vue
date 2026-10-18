<script setup lang="ts">
import type { Task } from '#shared/types/domain'

// The full-page view of one task (the project page shows the same editor in a docked pane).
definePageMeta({ key: route => `task-${route.params.id}-${route.params.taskId}` })

const route = useRoute()
const id = String(route.params.id)
const taskId = String(route.params.taskId)

const project = useProjects().getOne(id)
const task = useTasks().getOne(taskId)
// A task that exists but belongs to another project is not this project's task.
const current = computed(() => (task.data.value && task.data.value.projectId === id ? task.data.value : null))
useHead(() => ({ title: current.value?.title }))

const back = `/projects/${id}`
const missing = computed(() => task.isSuccess.value && !current.value)
// Deleted from here: the task is gone, so go back to the list.
const toList = () => navigateTo(back)
</script>

<template>
  <AppPageBase
    flush
    :breadcrumb="[
      { label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' },
      { label: project.data.value?.name ?? '…', to: back },
      { label: current?.title ?? '…' },
    ]"
    :back-to="back"
    :loading="task.isPending.value || project.isPending.value"
    :error="missing ? 'Task not found' : (task.error.value?.message ?? null)"
  >
    <AppPageContent v-if="current" width="lg">
      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <AppSection title="Task" flush>
          <FormTaskEdit bare :task="current" :project-id="id" @deleted="toList" />
        </AppSection>
        <AppSection title="Details" flush>
          <AppPropertyList>
            <AppProperty label="Status"><BadgeStatus :status="current.status" /></AppProperty>
            <AppProperty label="Project" :value="project.data.value?.name ?? id" />
            <AppProperty label="Created" :value="current.createdAt" />
            <AppProperty label="ID"><span class="font-mono text-xs">{{ current.id }}</span></AppProperty>
          </AppPropertyList>
        </AppSection>
      </div>
    </AppPageContent>
  </AppPageBase>
</template>
