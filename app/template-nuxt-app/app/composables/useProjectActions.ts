import type { Project } from '#shared/types/domain'

/** Project operations shared by the list and the detail page. */
export function useProjectActions() {
  const projects = useProjects()
  const tasks = useTasks()
  const typeToConfirm = useTypeToConfirm()
  const toast = useToast()
  const { $entities } = useNuxtApp()

  /** Ask (type the name), then delete the project and its tasks. Resolves true only when it was deleted. */
  async function askDelete(p: Project): Promise<boolean> {
    if (!(await typeToConfirm({ expected: p.name, noun: 'project', message: 'Its tasks are deleted with it.' }))) return false
    try {
      const own = await $entities.tasks.list({ filter: { projectId: p.id }, perPage: 500 })
      await Promise.all(own.items.map(t => $entities.tasks.remove(t.id)))
      await projects.deleteAsync(p.id)
      await tasks.refetch()
      toast.add({ title: 'Project deleted', color: 'success' })
      return true
    } catch {
      toast.add({ title: 'Could not delete the project', color: 'error' })
      return false
    }
  }

  return { askDelete }
}
