import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getTableColumns, getTableName } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { getAuthTables } from 'better-auth/db'
import { admin } from 'better-auth/plugins'
import * as schema from '../server/db/schema/auth.ts'
import { DEFAULT_ROLE, SUPERADMIN_ROLE } from '../src/roles.ts'

// The same plugins as server/utils/auth.ts (that file needs Nitro's auto-imports, so it cannot be loaded here).
const expected = getAuthTables({
  emailAndPassword: { enabled: true },
  plugins: [admin({ defaultRole: DEFAULT_ROLE, adminRoles: [SUPERADMIN_ROLE] })],
} as never)

describe('auth schema matches what better-auth expects for this config', () => {
  for (const [key, table] of Object.entries(expected)) {
    it(`${table.modelName}: every field is a camelCase column, nothing else but id`, () => {
      const drizzleTable = (schema as unknown as Record<string, PgTable>)[key]
      assert.ok(drizzleTable, `no drizzle table exported for "${key}"`)
      assert.equal(getTableName(drizzleTable), table.modelName)
      const columns = getTableColumns(drizzleTable) as Record<string, { name: string }>
      // The adapter maps a field through the property key; the SQL column name must be the same camelCase word.
      for (const column of Object.values(columns)) assert.match(column.name, /^[a-z][A-Za-z]*$/)
      for (const [name, column] of Object.entries(columns)) assert.equal(column.name, name, `${key}.${name} is stored as "${column.name}"`)
      const wanted = Object.entries(table.fields).map(([field, def]) => (def as { fieldName?: string }).fieldName ?? field)
      assert.deepEqual(Object.keys(columns).sort(), ['id', ...wanted].sort())
    })
  }
})
