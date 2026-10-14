<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import type { Task } from '#shared/types/domain'

// One page instance per project, so every query below can read the id once.
definePageMeta({ key: route => `project-${route.params.id}` })

const route = useRoute()
const router = useRouter()
const id = String(route.params.id)

const projects = useProjects()
const tasks = useTasks()
const project = projects.getOne(id)
useHead(() => ({ title: project.data.value?.name }))

const options = useRouteListOptions<Task>({ page: 1, perPage: 12, orderBy: { due: 'asc' } })
const list = tasks.getList({ ...options.value, filter: { ...(options.value.filter as object), projectId: id } })
watch(options, (v) => { list.options.value = { ...v, filter: { ...(v.filter as object), projectId: id } } }, { deep: true, immediate: true })
const openTasks = tasks.getList({ perPage: 1, filter: { projectId: id, status: { NE: 'done' } } })

const tabs = useProjectTabs(id, () => openTasks.data.value?.totalCount)

// ---- selection lives in the URL (?task=<id> or ?new=1) so it survives reloads and can be linked --------
const selectedId = computed(() => (route.query.task ? String(route.query.task) : null))
const creating = computed(() => route.query.new === '1')
const selected = tasks.getOne(selectedId)
const setQuery = (patch: Record<string, string | undefined>) => router.push({ query: { ...route.query, ...patch } })
const select = (t: Task) => setQuery({ task: t.id, new: undefined })
const startNew = () => setQuery({ task: undefined, new: '1' })
const closeEditor = () => setQuery({ task: undefined, new: undefined })
// A selected task that no longer exists (deleted here or elsewhere) must not linger in the URL. This is handled
// here, not in the editor's `deleted` event, because the editor unmounts as soon as the list refetches.
watch(() => !!selectedId.value && selected.isSuccess.value && selected.data.value === null, (gone) => { if (gone) void router.replace({ query: { ...route.query, task: undefined } }) })

// ---- layout ---------------------------------------------------------------------------------------------
// This route is client-only (local data), so a media query is safe to branch on.
const wide = useMediaQuery('(min-width: 1024px)')
// Mount the editor only once its task is loaded, so the form starts from the real values (no blank flash).
const hasEditor = computed(() => creating.value || !!selected.data.value)
const editorOpen = computed({ get: () => (creating.value || !!selectedId.value) && !wide.value, set: (v) => { if (!v) closeEditor() } })
const editingTask = computed<Task | null>(() => (creating.value ? null : selected.data.value ?? null))
</script>

<template>
  <AppPageBase
    flush
    :breadcrumb="[{ label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' }, { label: project.data.value?.name ?? '…' }]"
    back-to="/projects"
    :tabs="tabs"
    :actions="[{ label: 'New task', icon: 'i-lucide-plus', onSelect: startNew }]"
    :loading="project.isPending.value"
    :error="project.isSuccess.value && !project.data.value ? 'Project not found' : (project.error.value?.message ?? null)"
  >
    <!-- Overriding the slot: extra content next to the default cluster. -->
    <template #actions="{ actions }">
      <StatusBadge v-if="project.data.value" :status="project.data.value.status" />
      <AppActions :actions="actions" fold-below="md" />
    </template>

    <div class="flex min-h-0 flex-1 flex-col">
      <AppSplitView v-if="wide" id="project-workbench" :default-size="60" :min-size="25">
        <template #first>
          <TaskList v-model:options="options" :data="list.data.value?.items ?? []" :total="list.data.value?.totalCount ?? 0" :loading="list.isPending.value" :error="list.error.value?.message" :selected-id="selectedId" @select="select" />
        </template>
        <template #second>
          <TaskEditor v-if="hasEditor" :key="selectedId ?? 'new'" :task="editingTask" :project-id="id" @saved="(t: Task) => setQuery({ task: t.id, new: undefined })" @deleted="closeEditor" @close="closeEditor" />
          <AppEmptyState v-else icon="i-lucide-mouse-pointer-click" title="No task selected" description="Pick a task in the list, or create one." class="h-full" />
        </template>
      </AppSplitView>
      <TaskList v-else v-model:options="options" :data="list.data.value?.items ?? []" :total="list.data.value?.totalCount ?? 0" :loading="list.isPending.value" :error="list.error.value?.message" :selected-id="selectedId" @select="select" />
    </div>

    <USlideover v-model:open="editorOpen" side="right" title="Task" description="Edit the selected task">
      <template #body>
        <TaskEditor v-if="hasEditor" :key="selectedId ?? 'new'" :task="editingTask" :project-id="id" @saved="closeEditor" @deleted="closeEditor" @close="closeEditor" />
      </template>
    </USlideover>

  </AppPageBase>
</template>
