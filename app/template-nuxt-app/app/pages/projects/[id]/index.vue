<script setup lang="ts">
import { useLocalStorage, useMediaQuery } from '@vueuse/core'
import type { ToolbarItem, ToolbarMenuItem } from '@cw/pkg-nuxt-app-ui/modules/toolbar/app/components/AppToolbar.vue'
import type { Task } from '#shared/types/domain'

// One page instance per project, so every query below can read the id once.
definePageMeta({ key: route => `project-${route.params.id}` })

const route = useRoute()
const router = useRouter()
const id = String(route.params.id)
const { askDelete } = useProjectActions()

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
const startNew = () => { locked.value = false; setQuery({ task: undefined, new: '1' }) }
const closeEditor = () => setQuery({ task: undefined, new: undefined })
// A selected task that no longer exists (deleted here or elsewhere) must not linger in the URL. This is handled
// here, not in the editor's `deleted` event, because the editor unmounts as soon as the list refetches.
watch(() => !!selectedId.value && selected.isSuccess.value && selected.data.value === null, (gone) => { if (gone) void router.replace({ query: { ...route.query, task: undefined } }) })

// ---- layout ---------------------------------------------------------------------------------------------
// This route is client-only (local data), so a media query is safe to branch on.
const wide = useMediaQuery('(min-width: 1024px)')
const showPane = useLocalStorage('cw-template:task-pane', true)
const locked = ref(true)
// Mount the editor only once its task is loaded, so the form starts from the real values (no blank flash).
const hasEditor = computed(() => creating.value || !!selected.data.value)
const editorOpen = computed({ get: () => (creating.value || !!selectedId.value) && !wide.value, set: (v) => { if (!v) closeEditor() } })
const editingTask = computed<Task | null>(() => (creating.value ? null : selected.data.value ?? null))

const toolbarItems = computed<ToolbarItem[]>(() => [
  { id: 'pane', label: showPane.value ? 'Hide task editor' : 'Show task editor', icon: 'i-lucide-panel-right', active: showPane.value, pressed: showPane.value, onSelect: () => { showPane.value = !showPane.value } },
  { id: 'lock', label: locked.value ? 'Unlock to edit' : 'Lock editing', icon: locked.value ? 'i-lucide-lock' : 'i-lucide-lock-open', active: !locked.value, pressed: !locked.value, onSelect: () => { locked.value = !locked.value } },
])

const formOpen = ref(false)
const menu: ToolbarMenuItem[][] = [
  [
    { label: 'Edit project', icon: 'i-lucide-pencil', onSelect: () => { formOpen.value = true } },
    { label: 'New task', icon: 'i-lucide-plus', onSelect: startNew },
  ],
  [{ label: 'Delete project', icon: 'i-lucide-trash-2', color: 'error', onSelect: async () => { if (project.data.value && await askDelete(project.data.value)) await navigateTo('/projects') } }],
]
</script>

<template>
  <AppPageBase
    flush
    :mobile-actions="[]"
    :breadcrumb="[{ label: 'Projects', to: '/projects', icon: 'i-lucide-folder-kanban' }, { label: project.data.value?.name ?? '…' }]"
    back-to="/projects"
    :tabs="tabs"
    :loading="project.isPending.value"
    :error="project.isSuccess.value && !project.data.value ? 'Project not found' : (project.error.value?.message ?? null)"
  >
    <template #actions>
      <UButton label="New task" icon="i-lucide-plus" size="sm" @click="startNew" />
    </template>
    <template #right>
      <AppToolbar :items="toolbarItems" :menu="menu">
        <template #status>
          <StatusBadge v-if="project.data.value" :status="project.data.value.status" />
        </template>
      </AppToolbar>
    </template>

    <div class="flex min-h-0 flex-1 flex-col">
      <AppSplitView v-if="wide && showPane" id="project-workbench" :default-size="60" :min-size="25">
        <template #first>
          <TaskList v-model:options="options" :data="list.data.value?.items ?? []" :total="list.data.value?.totalCount ?? 0" :loading="list.isPending.value" :error="list.error.value?.message" :selected-id="selectedId" @select="select" />
        </template>
        <template #second>
          <TaskEditor v-if="hasEditor" :key="selectedId ?? 'new'" :task="editingTask" :project-id="id" :locked="locked && !creating" @saved="(t: Task) => setQuery({ task: t.id, new: undefined })" @deleted="closeEditor" @close="closeEditor" />
          <AppEmptyState v-else icon="i-lucide-mouse-pointer-click" title="No task selected" description="Pick a task in the list, or create one." class="h-full" />
        </template>
      </AppSplitView>
      <TaskList v-else v-model:options="options" :data="list.data.value?.items ?? []" :total="list.data.value?.totalCount ?? 0" :loading="list.isPending.value" :error="list.error.value?.message" :selected-id="selectedId" @select="select" />
    </div>

    <USlideover v-model:open="editorOpen" side="right" title="Task" description="Edit the selected task">
      <template #body>
        <TaskEditor v-if="hasEditor" :key="selectedId ?? 'new'" :task="editingTask" :project-id="id" :locked="locked && !creating" @saved="closeEditor" @deleted="closeEditor" @close="closeEditor" />
      </template>
    </USlideover>

    <ProjectFormModal v-model:open="formOpen" :project="project.data.value ?? null" />
  </AppPageBase>
</template>
