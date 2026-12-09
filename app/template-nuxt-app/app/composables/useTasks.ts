import { useEntity } from '@cwdev/pkg-ts-web'
import type { Task } from '#shared/types/domain'

/** The adapter-agnostic tasks API every page uses (local or server, see plugins/10.entities.ts). */
export const useTasks = () => useEntity<Task, Partial<Omit<Task, 'id'>>>(useNuxtApp().$entities.tasks as never, 'tasks')
