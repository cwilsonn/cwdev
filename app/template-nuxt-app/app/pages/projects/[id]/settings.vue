<script setup lang="ts">
import type { Project } from '#shared/types/domain'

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
// Editing opens the project in the detail pane (URL: ?edit=<id>), like every other edit in the app. The record is
// the page's own project, so `load` hands it back whatever the id.
const detail = useDetailSelection<Project>({ param: 'edit', load: () => project })
</script>

<template>
  <AppPageBase
    flush
    :detail-open="detail.open.value"
    detail-title="Edit project"
    @close-detail="detail.close"
    :breadcrumb="[{ label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' }, { label: project.data.value?.name ?? '…', to: `/projects/${id}` }, { label: 'Settings' }]"
    back-to="/projects"
    :tabs="tabs"
    :loading="project.isPending.value"
    :error="project.isSuccess.value && !project.data.value ? 'Project not found' : (project.error.value?.message ?? null)"
  >
    <AppPageContent v-if="project.data.value" width="md">
      <AppSection title="Details" flush>
        <template #actions>
          <AppActions compact size="xs" :actions="[{ label: 'Edit project', icon: 'i-lucide-pencil', exposed: true, onSelect: () => detail.select(project.data.value!) }]" />
        </template>
        <AppPropertyList>
          <AppProperty label="Name" :value="project.data.value.name" />
          <AppProperty label="Status"><BadgeStatus :status="project.data.value.status" /></AppProperty>
          <AppProperty label="Owner" :value="project.data.value.owner" />
          <AppProperty label="Due" :value="project.data.value.due" />
          <AppProperty label="Created" :value="project.data.value.createdAt" />
        </AppPropertyList>
      </AppSection>
      <AppSection title="Danger zone" tone="danger" description="Deleting a project also deletes its tasks.">
        <UButton label="Delete project" icon="i-lucide-trash-2" color="error" variant="soft" @click="async () => { if (await askDelete(project.data.value!)) await navigateTo('/projects') }" />
      </AppSection>
    </AppPageContent>
    <template #detail>
      <FormProjectEdit v-if="detail.shown.value" :key="detail.shownKey.value!" :project="detail.shown.value.record" @saved="detail.close" @deleted="navigateTo('/projects')" />
    </template>
  </AppPageBase>
</template>
