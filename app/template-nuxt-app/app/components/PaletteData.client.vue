<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
/**
 * Feeds the command palette (⌘K) with live data: projects and tasks jump to their pages, plus a few actions.
 * Client-only (the data is in the browser database); renders nothing. Registrations follow the data and
 * disappear if this component is ever unmounted.
 */
const palette = useCommandPalette()
const projects = useProjects().getAll({ orderBy: { name: 'asc' } })
const tasks = useTasks().getAll({ orderBy: { title: 'asc' } })
const toast = useToast()
const colorMode = useColorMode()
const queryClient = useQueryClient()
const { $resetDemoData } = useNuxtApp()
const confirm = useConfirm()

const projectName = computed(() => new Map((projects.data.value ?? []).map(p => [p.id, p.name])))

palette.register('projects', () => ({
  id: 'projects',
  label: 'Projects',
  items: (projects.data.value ?? []).map(p => ({ id: `project:${p.id}`, label: p.name, suffix: p.status, icon: 'i-lucide-folder-kanban', to: `/projects/${p.id}` })),
}))
palette.register('tasks', () => ({
  id: 'tasks',
  label: 'Tasks',
  items: (tasks.data.value ?? []).map(t => ({ id: `task:${t.id}`, label: t.title, suffix: projectName.value.get(t.projectId), icon: 'i-lucide-check-square', to: `/projects/${t.projectId}?task=${t.id}` })),
}))
palette.register('actions', () => ({
  id: 'actions',
  label: 'Actions',
  items: [
    { label: 'New project', icon: 'i-lucide-folder-plus', to: '/projects?new=1' },
    { label: 'Open all tasks', icon: 'i-lucide-list-checks', to: '/tasks' },
    { label: 'Toggle color mode', icon: 'i-lucide-sun-moon', onSelect: () => { colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark' } },
    {
      label: 'Reset demo data…',
      icon: 'i-lucide-rotate-ccw',
      onSelect: async () => {
        if (!(await confirm({ title: 'Reset demo data?', description: 'All projects and tasks are replaced with the sample data.', confirmLabel: 'Reset' }))) return
        await $resetDemoData()
        await queryClient.invalidateQueries()
        toast.add({ title: 'Demo data reset', color: 'success' })
      },
    },
  ],
}))
</script>

<template>
  <span hidden />
</template>
