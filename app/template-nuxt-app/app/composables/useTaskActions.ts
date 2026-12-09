import type { Task } from '#shared/types/domain'

/** Task operations shared by the editor and the tasks table. */
export function useTaskActions() {
  const tasks = useTasks()
  const confirm = useConfirm()
  const toast = useToast()

  /** Ask, then delete. Resolves true only when the task was deleted. */
  async function askDelete(task: Task): Promise<boolean> {
    if (!(await confirm({ title: 'Delete task?', description: task.title, confirmLabel: 'Delete' }))) return false
    try {
      await tasks.deleteAsync(task.id)
      toast.add({ title: 'Task deleted', color: 'success' })
      return true
    } catch {
      toast.add({ title: 'Could not delete the task', color: 'error' })
      return false
    }
  }

  return { askDelete }
}
