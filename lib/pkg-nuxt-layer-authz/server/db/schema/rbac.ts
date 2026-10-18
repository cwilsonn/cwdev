import { pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'

/**
 * RBAC tables. A user's role name (a plain column on the user, written by the authn layer) matches `role.name`;
 * each role has many permissions, a permission being a (domain, operation) tuple unique per role.
 * Columns are camelCase on purpose, like the auth tables, so one naming rule holds across layers.
 */
export const role = pgTable('role', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
  description: text('description'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const permission = pgTable('permission', {
  id: uuid('id').primaryKey().defaultRandom(),
  // A plain reference inside this layer's own pair of tables; no layer references another layer's tables.
  roleId: uuid('roleId').notNull().references(() => role.id, { onDelete: 'cascade' }),
  domain: text('domain').notNull(),
  operation: text('operation').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
}, t => [
  unique('permission_role_domain_operation_unique').on(t.roleId, t.domain, t.operation),
])
