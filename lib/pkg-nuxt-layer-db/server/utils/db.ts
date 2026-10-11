import { join, resolve } from 'node:path'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import * as schema from '#cw/db-schema'

export type Db = NodePgDatabase<typeof schema>
export interface DbConnection {
  db: Db
  kind: 'pg' | 'pglite'
  close: () => Promise<void>
}

/**
 * `DATABASE_URL` decides the engine:
 *   postgres://...            node-postgres pool (real servers, Docker, managed Postgres)
 *   pglite:./.data/pglite     PGlite (Postgres in WASM) persisted in that directory
 *   pglite:memory             PGlite in memory (tests)
 *   unset                     PGlite in `.data/pglite`: a fresh clone runs with no database to install
 * PGlite and Postgres share one dialect, so code and migrations are identical.
 */
async function connect(): Promise<DbConnection> {
  const url = process.env.DATABASE_URL?.trim()
  if (url && /^postgres(ql)?:/i.test(url)) {
    const [{ Pool }, { drizzle }] = await Promise.all([import('pg'), import('drizzle-orm/node-postgres')])
    const pool = new Pool({ connectionString: url })
    return { db: drizzle(pool, { schema }), kind: 'pg', close: () => pool.end() }
  }
  const target = url?.replace(/^pglite:(\/\/)?/i, '') || '.data/pglite'
  const [{ PGlite }, { drizzle }] = await Promise.all([import('@electric-sql/pglite'), import('drizzle-orm/pglite')])
  const client = target === 'memory' ? new PGlite() : new PGlite(resolve(process.cwd(), target))
  // The two Drizzle database types share the query API used by server code.
  return { db: drizzle(client, { schema }) as unknown as Db, kind: 'pglite', close: () => client.close() }
}

// One connection per process, also across dev hot reloads (a second PGlite on the same directory would corrupt it).
const globalKey = Symbol.for('cw:db')
const holder = globalThis as unknown as Record<symbol, DbConnection | undefined>
export const dbConnection: DbConnection = holder[globalKey] ??= await connect()

/** Shared Drizzle client; auto-imported in server code. */
export const db: Db = dbConnection.db
/** Every table contributed by the app and its layers (also importable as `#cw/db-schema`). */
export { schema }
export const migrationsFolder = () => process.env.CW_DB_MIGRATIONS ?? join(process.cwd(), 'db/migrations')
