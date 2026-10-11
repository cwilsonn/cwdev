<script setup lang="ts">
definePageMeta({ key: route => `project-${route.params.id}-settings` })

const route = useRoute()
const id = String(route.params.id)
const projects = useProjects()
const tasks = useTasks()
const project = projects.getOne(id)
useHead(() => ({ title: project.data.value ? `${project.data.value.name} · Settings` : undefined }))
const openTasks = tasks.getList({ perPage: 1, filter: { projectId: id, status: { NE: 'done' } } })
const tabs = useProjectTabs(id, () => openTasks.data.value?.totalCount)
const { askDelete } = useProjectActions()
const formOpen = ref(false)
</script>

<template>
  <AppPageBase
    :breadcrumb="[{ label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' }, { label: project.data.value?.name ?? '…', to: `/projects/${id}` }, { label: 'Settings' }]"
    back-to="/projects"
    :tabs="tabs"
    :loading="project.isPending.value"
    :error="project.isSuccess.value && !project.data.value ? 'Project not found' : (project.error.value?.message ?? null)"
  >
    <div v-if="project.data.value" class="max-w-xl space-y-4 overflow-auto p-2">
      <UCard>
        <template #header><span class="font-semibold">Details</span></template>
        <dl class="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt class="text-muted">Name</dt><dd>{{ project.data.value.name }}</dd>
          <dt class="text-muted">Status</dt><dd><StatusBadge :status="project.data.value.status" /></dd>
          <dt class="text-muted">Owner</dt><dd>{{ project.data.value.owner }}</dd>
          <dt class="text-muted">Due</dt><dd>{{ project.data.value.due ?? '—' }}</dd>
          <dt class="text-muted">Created</dt><dd>{{ project.data.value.createdAt }}</dd>
        </dl>
        <template #footer><UButton label="Edit project" icon="i-lucide-pencil" color="neutral" variant="outline" @click="formOpen = true" /></template>
      </UCard>
      <UCard>
        <template #header><span class="font-semibold text-error">Danger zone</span></template>
        <p class="mb-3 text-sm text-muted">Deleting a project also deletes its tasks.</p>
        <UButton label="Delete project" icon="i-lucide-trash-2" color="error" variant="soft" @click="async () => { if (await askDelete(project.data.value!)) await navigateTo('/projects') }" />
      </UCard>
    </div>
    <ProjectFormModal v-model:open="formOpen" :project="project.data.value ?? null" />
  </AppPageBase>
</template>
