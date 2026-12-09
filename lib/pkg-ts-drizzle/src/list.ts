import { and, count, type SQL } from 'drizzle-orm'
import type { PgDatabase, PgTable } from 'drizzle-orm/pg-core'
import type { ListOptions, ListResponse } from '@cwdev/pkg-ts-core'
import { listQuery, type ListQueryConfig } from './compile.ts'

/**
 * Run a list query: one page of rows plus the total that matches the filters.
 * `db` is any Drizzle Postgres database (node-postgres, PGlite, ...); rows come back as the table's raw rows,
 * map them to your API shape afterwards.
 */
export async function listRows<T extends PgTable>(
  db: PgDatabase<any, any, any>,
  table: T,
  options: ListOptions<any, any> | undefined,
  config: ListQueryConfig & { /** always applied, e.g. tenant/owner scoping that clients must not control */ base?: SQL },
): Promise<ListResponse<T['$inferSelect']>> {
  const q = listQuery(options, config)
  const where = config.base && q.where ? and(config.base, q.where) : (config.base ?? q.where)
  const [rows, totals] = await Promise.all([
    db.select().from(table as PgTable).where(where).orderBy(...q.orderBy).limit(q.limit).offset(q.offset),
    db.select({ n: count() }).from(table as PgTable).where(where),
  ])
  return { items: rows as T['$inferSelect'][], totalCount: Number(totals[0]?.n ?? 0), page: q.page, perPage: q.perPage }
}
