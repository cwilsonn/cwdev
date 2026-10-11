import { useEntity } from '@cw/pkg-ts-web'
import type { Project, Task } from '#shared/types/domain'

/** The adapter-agnostic entity API every page uses. */
export const useProjects = () => useEntity<Project, Partial<Omit<Project, 'id'>>>(useNuxtApp().$entities.projects as never, 'projects')
export const useTasks = () => useEntity<Task, Partial<Omit<Task, 'id'>>>(useNuxtApp().$entities.tasks as never, 'tasks')
