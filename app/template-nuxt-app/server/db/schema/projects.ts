import { date, index, integer, pgTable, text } from 'drizzle-orm/pg-core'

/** Demo domain tables. They live in the app's own server/db/schema, next to the layers' tables. */
export const projects = pgTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  status: text('status').notNull(),
  owner: text('owner').notNull(),
  due: date('due', { mode: 'string' }),
  color: text('color').notNull().default('sky'),
  createdAt: date('createdAt', { mode: 'string' }).notNull().defaultNow()
})

export const tasks = pgTable('tasks', {
  id: text('id').primaryKey(),
  // Same-app foreign key: deleting a project removes its tasks.
  projectId: text('projectId').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  status: text('status').notNull(),
  priority: integer('priority').notNull().default(2),
  // The API exposes assignee as { name, team } | null; stored flat so it can be filtered and indexed.
  assigneeName: text('assigneeName'),
  assigneeTeam: text('assigneeTeam'),
  due: date('due', { mode: 'string' }),
  notes: text('notes').notNull().default(''),
  createdAt: date('createdAt', { mode: 'string' }).notNull().defaultNow()
}, t => [
  index('tasks_projectId_idx').on(t.projectId),
  index('tasks_status_idx').on(t.status)
])
