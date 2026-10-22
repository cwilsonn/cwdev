import { existsSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Apply generated migrations (`db/migrations`, from `drizzle-kit generate`) at startup.
 * CW_DB_MIGRATE=on|off. Default: on for PGlite and in development, off for a real Postgres in production
 * (run `pnpm db:migrate` as a deploy step there).
 */
export default defineNitroPlugin(async () => {
  try {
    await migrateIfEnabled()
  } finally {
    markDbReady()
  }
})

async function migrateIfEnabled() {
  const setting = process.env.CW_DB_MIGRATE
  const enabled = setting ? setting === 'on' : dbConnection.kind === 'pglite' || process.env.NODE_ENV !== 'production'
  if (!enabled) return
  const folder = migrationsFolder()
  if (!existsSync(join(folder, 'meta/_journal.json'))) {
    console.warn(`[cw-db] no migrations in ${folder}; run \`pnpm db:generate\` after adding tables`)
    return
  }
  if (dbConnection.kind === 'pg') {
    const { migrate } = await import('drizzle-orm/node-postgres/migrator')
    await migrate(dbConnection.db, { migrationsFolder: folder })
  } else {
    const { migrate } = await import('drizzle-orm/pglite/migrator')
    await migrate(dbConnection.db as never, { migrationsFolder: folder })
  }
  console.info(`[cw-db] migrations applied (${dbConnection.kind})`)
}
