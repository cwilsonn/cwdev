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
    flush
    :breadcrumb="[{ label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' }, { label: project.data.value?.name ?? '…', to: `/projects/${id}` }, { label: 'Settings' }]"
    back-to="/projects"
    :tabs="tabs"
    :loading="project.isPending.value"
    :error="project.isSuccess.value && !project.data.value ? 'Project not found' : (project.error.value?.message ?? null)"
  >
    <AppPageContent v-if="project.data.value" width="md">
      <AppSection title="Details" flush>
        <AppPropertyList>
          <AppProperty label="Name" :value="project.data.value.name" />
          <AppProperty label="Status"><StatusBadge :status="project.data.value.status" /></AppProperty>
          <AppProperty label="Owner" :value="project.data.value.owner" />
          <AppProperty label="Due" :value="project.data.value.due" />
          <AppProperty label="Created" :value="project.data.value.createdAt" />
        </AppPropertyList>
        <template #footer><UButton label="Edit project" icon="i-lucide-pencil" color="neutral" variant="outline" @click="formOpen = true" /></template>
      </AppSection>
      <AppSection title="Danger zone" tone="danger" description="Deleting a project also deletes its tasks.">
        <UButton label="Delete project" icon="i-lucide-trash-2" color="error" variant="soft" @click="async () => { if (await askDelete(project.data.value!)) await navigateTo('/projects') }" />
      </AppSection>
    </AppPageContent>
    <UModal v-model:open="formOpen" title="Edit project" description="Name, status, owner and due date">
      <template #body>
        <ProjectEditor :project="project.data.value ?? null" @saved="formOpen = false" @deleted="navigateTo('/projects')" />
      </template>
    </UModal>
  </AppPageBase>
</template>
