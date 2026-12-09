import { z } from 'zod'

export const PROJECT_STATUSES = ['planned', 'active', 'paused', 'done'] as const
/** Colours a project can carry (the demo does not render it yet; it is an editable property). */
export const PROJECT_COLORS = ['orange', 'sky', 'emerald', 'violet', 'rose', 'amber'] as const
export const TASK_STATUSES = ['todo', 'doing', 'review', 'done'] as const
/** 1 = low ... 4 = urgent. */
export const PRIORITIES = [1, 2, 3, 4] as const
export const PRIORITY_LABELS: Record<number, string> = { 1: 'Low', 2: 'Normal', 3: 'High', 4: 'Urgent' }

export const PEOPLE = [
  { name: 'Ada', team: 'platform' }, { name: 'Grace', team: 'platform' }, { name: 'Linus', team: 'infra' },
  { name: 'Margaret', team: 'design' }, { name: 'Dennis', team: 'infra' }, { name: 'Barbara', team: 'design' },
]

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(60, 'At most 60 characters'),
  status: z.enum(PROJECT_STATUSES),
  owner: z.string().trim().min(1, 'Required'),
  due: isoDate.nullable(),
  color: z.enum(PROJECT_COLORS),
})
export type ProjectInput = z.infer<typeof projectSchema>
export interface Project extends ProjectInput { id: string, createdAt: string }

export const taskSchema = z.object({
  title: z.string().trim().min(2, 'At least 2 characters').max(120),
  projectId: z.string().min(1, 'Pick a project'),
  status: z.enum(TASK_STATUSES),
  priority: z.number().int().min(1).max(4),
  /** Nested object on purpose: lets the demo filter on `assignee.team` (relation-style filters). */
  assignee: z.object({ name: z.string().min(1), team: z.string().min(1) }).nullable(),
  due: isoDate.nullable(),
  notes: z.string().max(2000),
})
export type TaskInput = z.infer<typeof taskSchema>
export interface Task extends TaskInput { id: string, createdAt: string }
