import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { projects as projectsTable, tasks as tasksTable } from '#cw/db-schema'
import { projectSchema, taskSchema, type Project, type Task } from '#shared/types/domain'

// Entity operations are guarded by the authz layer: reading is `view`, writing is `create`/`edit`/`delete`.
const PERMISSION_OPERATION = { list: 'view', get: 'view', create: 'create', update: 'edit', delete: 'delete' } as const
const authorizeFor = (domain: string) => async (event: H3Event, operation: keyof typeof PERMISSION_OPERATION) => {
  await requirePermission(event, domain, PERMISSION_OPERATION[operation])
}

type ProjectRow = typeof projectsTable.$inferSelect
type TaskRow = typeof tasksTable.$inferSelect

const today = () => new Date().toISOString().slice(0, 10)

/** REST handlers for projects (see server/api/projects). */
export const projectsApi = defineEntity({
  table: projectsTable,
  id: projectsTable.id,
  fields: {
    id: projectsTable.id, name: projectsTable.name, status: projectsTable.status, owner: projectsTable.owner,
    due: projectsTable.due, color: projectsTable.color, createdAt: projectsTable.createdAt
  },
  search: [projectsTable.name, projectsTable.owner],
  toApi: (r: ProjectRow): Project => ({ id: r.id, name: r.name, status: r.status as Project['status'], owner: r.owner, due: r.due, color: r.color, createdAt: r.createdAt }),
  authorize: authorizeFor('projects'),
  create: projectSchema,
  update: projectSchema.partial(),
  toInsert: (input, id) => ({ ...input, id, createdAt: today() }),
  toUpdate: input => input
})

/** REST handlers for tasks (see server/api/tasks). */
export const tasksApi = defineEntity({
  table: tasksTable,
  id: tasksTable.id,
  fields: {
    id: tasksTable.id, projectId: tasksTable.projectId, title: tasksTable.title, status: tasksTable.status,
    priority: tasksTable.priority, 'assignee.name': tasksTable.assigneeName, 'assignee.team': tasksTable.assigneeTeam,
    due: tasksTable.due, notes: tasksTable.notes, createdAt: tasksTable.createdAt
  },
  search: [tasksTable.title, tasksTable.notes],
  toApi: (r: TaskRow): Task => ({
    id: r.id, projectId: r.projectId, title: r.title, status: r.status as Task['status'], priority: r.priority,
    assignee: r.assigneeName && r.assigneeTeam ? { name: r.assigneeName, team: r.assigneeTeam } : null,
    due: r.due, notes: r.notes, createdAt: r.createdAt
  }),
  authorize: authorizeFor('tasks'),
  create: taskSchema,
  update: taskSchema.partial(),
  toInsert: (input, id) => ({ id, projectId: input.projectId, title: input.title, status: input.status, priority: input.priority, assigneeName: input.assignee?.name ?? null, assigneeTeam: input.assignee?.team ?? null, due: input.due, notes: input.notes, createdAt: today() }),
  toUpdate: (input) => {
    const { assignee, ...rest } = input
    return { ...rest, ...(assignee !== undefined ? { assigneeName: assignee?.name ?? null, assigneeTeam: assignee?.team ?? null } : {}) }
  }
})

/** Replace everything with the demo data (dev tooling and the first-run seed). */
export async function seedDemoData() {
  const { projects, tasks } = demoData()
  await db.transaction(async (tx) => {
    await tx.delete(tasksTable)
    await tx.delete(projectsTable)
    await tx.insert(projectsTable).values(projects)
    await tx.insert(tasksTable).values(tasks.map(t => ({
      id: t.id, projectId: t.projectId, title: t.title, status: t.status, priority: t.priority,
      assigneeName: t.assignee?.name ?? null, assigneeTeam: t.assignee?.team ?? null, due: t.due, notes: t.notes, createdAt: t.createdAt
    })))
  })
}
export const hasProjects = async () => (await db.select({ id: projectsTable.id }).from(projectsTable).where(eq(projectsTable.id, 'p1')).limit(1)).length > 0
