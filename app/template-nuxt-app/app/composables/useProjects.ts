import { useEntity } from '@cwdev/pkg-ts-web'
import type { Project } from '#shared/types/domain'

/** The adapter-agnostic projects API every page uses (local or server, see plugins/10.entities.ts). */
export const useProjects = () => useEntity<Project, Partial<Omit<Project, 'id'>>>(useNuxtApp().$entities.projects as never, 'projects')
