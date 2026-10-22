import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import pg from 'pg'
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
function connect(): DbConnection {
  const url = process.env.DATABASE_URL?.trim()
  if (url && /^postgres(ql)?:/i.test(url)) {
    const pool = new Pool({ connectionString: url })
    return { db: drizzlePg(pool, { schema }), kind: 'pg', close: () => pool.end() }
  }
  const target = url?.replace(/^pglite:(\/\/)?/i, '') || '.data/pglite'
  const dir = target === 'memory' ? null : resolve(process.cwd(), target)
  if (dir) mkdirSync(dirname(dir), { recursive: true })   // PGlite creates the data directory, not its parents
  const client = dir ? new PGlite(dir) : new PGlite()
  // The two Drizzle database types share the query API used by server code.
  return { db: drizzlePglite(client, { schema }) as unknown as Db, kind: 'pglite', close: () => client.close() }
}

// One connection per process, also across dev hot reloads (a second PGlite on the same directory would corrupt it).
const { Pool } = pg
const globalKey = Symbol.for('cw:db')
const holder = globalThis as unknown as Record<symbol, DbConnection | undefined>
export const dbConnection: DbConnection = holder[globalKey] ??= connect()

/** Shared Drizzle client; auto-imported in server code. */
export const db: Db = dbConnection.db
/** Every table contributed by the app and its layers (also importable as `#cw/db-schema`). */
export { schema }
export const migrationsFolder = () => process.env.CW_DB_MIGRATIONS ?? join(process.cwd(), 'db/migrations')

// Readiness of the schema: resolved by the migrate plugin once its step is over, whether it applied migrations,
// skipped them (a real Postgres in production migrates as a deploy step) or failed (the error is thrown there).
// Kept on `globalThis` like the connection, so a dev hot reload does not create a second one.
const readyKey = Symbol.for('cw:db:ready')
interface Ready { promise: Promise<void>, resolve: () => void }
const ready = (holder as unknown as Record<symbol, Ready | undefined>)[readyKey] ??= (() => {
  let resolve!: () => void
  const promise = new Promise<void>((r) => { resolve = r })
  return { promise, resolve }
})()

/**
 * Resolves when the database schema is ready to use. Code that touches tables at startup (seeds) chains on it with
 * `.then(...)`. **Do not `await` it at the top level of a Nitro plugin**: plugins run one after another, so waiting
 * for the migrate plugin from one that runs before it would never finish.
 */
export const dbReady: Promise<void> = ready.promise
/** Called by the migrate plugin when its step is over. */
export const markDbReady = () => ready.resolve()
