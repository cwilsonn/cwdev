import { and, eq, type AnyColumn, type SQL } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import type { H3Event } from 'h3'
import { FilterError, listOptionsFromQuery, type ListResponse } from '@cwdev/pkg-ts-core'
import { listRows, queryCoercer, type FieldMap } from '@cwdev/pkg-ts-drizzle'

/** Anything with zod's `safeParse` (zod 3/4); valibot users can wrap theirs. */
export interface Parser<T> {
  safeParse(value: unknown): { success: true, data: T } | { success: false, error: { issues: unknown[] } }
}

export type EntityOperation = 'list' | 'get' | 'create' | 'update' | 'delete'

export interface EntityConfig<TRow extends Record<string, unknown>, TApi, TCreate, TUpdate> {
  table: PgTable
  /** Primary key column; ids are strings. */
  id: AnyColumn
  /** Filter/sort path whitelist; also drives query-string coercion. */
  fields: FieldMap
  /** Columns the `keyword` searches. */
  search?: AnyColumn[]
  /** Stable paging key. Default: the id column. */
  tiebreak?: AnyColumn
  /** Row -> API object. */
  toApi: (row: TRow) => TApi
  /** Validated create payload -> insertable row (include the generated id passed in). */
  toInsert: (input: TCreate, id: string) => Record<string, unknown>
  /** Validated partial payload -> columns to set. */
  toUpdate: (input: TUpdate) => Record<string, unknown>
  create: Parser<TCreate>
  update: Parser<TUpdate>
  /** Throw (createError 401/403) to refuse. Called before anything touches the database. */
  authorize?: (event: H3Event, operation: EntityOperation) => void | Promise<void>
  /** A condition ANDed onto every query (tenant/owner scoping). Clients cannot influence it. */
  scope?: (event: H3Event) => SQL | undefined | Promise<SQL | undefined>
  newId?: () => string
  maxPerPage?: number
}

const bad = (statusCode: number, statusMessage: string, data?: unknown) => createError({ statusCode, statusMessage, data })

/**
 * REST handlers for one table on top of the shared list contract:
 *
 *   server/api/projects/index.get.ts      export default projects.list
 *   server/api/projects/index.post.ts     export default projects.create
 *   server/api/projects/[id].get.ts       export default projects.get
 *   server/api/projects/[id].patch.ts     export default projects.update
 *   server/api/projects/[id].delete.ts    export default projects.remove
 *
 * List queries take the shared query-string format (`?page=2&filter[status][]=active&orderBy[name]=asc`), 400 on unknown
 * fields or operators; bodies are validated with the given parsers (422); 404 for missing rows; `scope` and `authorize` guard all five.
 */
export function defineEntity<TRow extends Record<string, unknown>, TApi, TCreate, TUpdate>(config: EntityConfig<TRow, TApi, TCreate, TUpdate>) {
  const coerceFilter = queryCoercer(config.fields)
  const tiebreak = config.tiebreak ?? config.id
  const newId = config.newId ?? (() => crypto.randomUUID())

  async function guard(event: H3Event, op: EntityOperation) {
    await config.authorize?.(event, op)
    return config.scope?.(event)
  }
  const idOf = (event: H3Event) => {
    const id = getRouterParam(event, 'id')
    if (!id) throw bad(400, 'Missing id')
    return id
  }
  const parse = <T>(parser: Parser<T>, body: unknown): T => {
    const r = parser.safeParse(body)
    if (!r.success) throw bad(422, 'Invalid payload', r.error.issues)
    return r.data
  }
  const withId = (id: string, scope?: SQL) => (scope ? and(eq(config.id, id), scope)! : eq(config.id, id))

  return {
    list: defineEventHandler(async (event): Promise<ListResponse<TApi>> => {
      const scope = await guard(event, 'list')
      const parsed = listOptionsFromQuery(getRequestURL(event).search, { coerceFilter })
      if (config.maxPerPage && (parsed.perPage ?? 0) > config.maxPerPage) parsed.perPage = config.maxPerPage
      try {
        const result = await listRows(db, config.table, parsed, { fields: config.fields, search: config.search, tiebreak, base: scope })
        return { ...result, items: (result.items as unknown as TRow[]).map(config.toApi) }
      } catch (e) {
        if (e instanceof FilterError) throw bad(400, e.message)
        throw e
      }
    }),

    get: defineEventHandler(async (event): Promise<TApi> => {
      const scope = await guard(event, 'get')
      const [row] = await db.select().from(config.table as PgTable).where(withId(idOf(event), scope)).limit(1)
      if (!row) throw bad(404, 'Not found')
      return config.toApi(row as unknown as TRow)
    }),

    create: defineEventHandler(async (event): Promise<TApi> => {
      await guard(event, 'create')
      const input = parse(config.create, await readBody(event))
      const [row] = await db.insert(config.table as PgTable).values(config.toInsert(input, newId())).returning()
      setResponseStatus(event, 201)
      return config.toApi(row as unknown as TRow)
    }),

    update: defineEventHandler(async (event): Promise<TApi> => {
      const scope = await guard(event, 'update')
      const input = parse(config.update, await readBody(event))
      const set = config.toUpdate(input)
      if (!Object.keys(set).length) throw bad(422, 'Nothing to update')
      const [row] = await db.update(config.table as PgTable).set(set).where(withId(idOf(event), scope)).returning()
      if (!row) throw bad(404, 'Not found')
      return config.toApi(row as unknown as TRow)
    }),

    remove: defineEventHandler(async (event) => {
      const scope = await guard(event, 'delete')
      const rows = await db.delete(config.table as PgTable).where(withId(idOf(event), scope)).returning()
      if (!rows.length) throw bad(404, 'Not found')
      setResponseStatus(event, 204)
      return null
    }),
  }
}
