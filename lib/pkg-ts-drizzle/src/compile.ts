import {
  type AnyColumn, type SQL,
  and, asc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, not, or, sql,
} from 'drizzle-orm'
import {
  type FilterNode, type FilterOperator, type FilterScalar, type FilterValue,
  FilterError, pageOffset, toFilterNode, withListDefaults, type ListOptions,
} from '@cwdev/pkg-ts-core'

/**
 * How a filter/sort path (`status`, `assignee.team`) maps to SQL. A bare column is the common case.
 * Paths are a whitelist: a path that is not mapped is rejected, so a client can never reach a column
 * you did not expose.
 */
export interface FieldDef {
  column: AnyColumn
  /**
   * Compare and sort text case-insensitively (`lower(col)`), matching the in-memory reference.
   * Default: true for text/varchar/char columns, false otherwise.
   */
  ci?: boolean
  /**
   * Wrap a condition on this field, e.g. `c => exists(select 1 from tags where tags.task_id = tasks.id and ${c})`
   * for a to-many relation. Negative operators then mean "no related row matches", like the reference.
   */
  wrap?: (condition: SQL) => SQL
}
export type FieldMap = Record<string, AnyColumn | FieldDef>

const TEXT_TYPES = new Set(['PgText', 'PgVarchar', 'PgChar'])
const isColumn = (f: AnyColumn | FieldDef): f is AnyColumn => 'dataType' in f

interface Resolved { column: AnyColumn, ci: boolean, wrap?: (c: SQL) => SQL }

function resolve(fields: FieldMap, path: string): Resolved {
  const f = fields[path]
  if (!f) throw new FilterError(`Unknown field "${path}"`)
  const def: FieldDef = isColumn(f) ? { column: f } : f
  return { column: def.column, ci: def.ci ?? TEXT_TYPES.has(def.column.columnType), wrap: def.wrap }
}

/** Date columns want Date objects; the wire format delivers ISO strings. */
function value(col: AnyColumn, v: FilterScalar): unknown {
  return col.dataType === 'date' && typeof v === 'string' ? new Date(v) : v
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, '\\$&')
const first = (v: FilterValue): FilterScalar => (Array.isArray(v) ? (v[0] ?? null) : v)
const asList = (v: FilterValue): FilterScalar[] => (Array.isArray(v) ? v : [v])
const FALSE = sql`false`
const TRUE = sql`true`

function inList(r: Resolved, list: FilterScalar[]): SQL {
  const nonNull = list.filter((x): x is Exclude<FilterScalar, null> => x !== null).map(x => value(r.column, x))
  const parts: SQL[] = []
  if (nonNull.length) parts.push(inArray(r.column, nonNull as never[]))
  if (list.some(x => x === null)) parts.push(isNull(r.column))
  return parts.length === 0 ? FALSE : parts.length === 1 ? parts[0]! : or(...parts)!
}

function positive(op: FilterOperator, r: Resolved, v: FilterValue): SQL {
  const col = r.column
  const text = sql`${col}::text`
  switch (op) {
    case 'EQ': {
      if (Array.isArray(v)) return inList(r, v)
      return v === null ? isNull(col) : eq(col, value(col, v) as never)
    }
    case 'IN': return inList(r, asList(v))
    case 'IS': {
      const x = first(v)
      return x === null ? isNull(col) : eq(col, x as never)
    }
    case 'GT': case 'GTE': case 'LT': case 'LTE': {
      const x = first(v)
      if (x === null) return FALSE      // comparisons with null never match
      const rhs = value(col, x)
      const [l, rr] = r.ci && typeof rhs === 'string' ? [sql`lower(${col})`, sql`lower(${rhs})`] : [sql`${col}`, sql`${rhs}`]
      const fn = { GT: gt, GTE: gte, LT: lt, LTE: lte }[op]
      return fn(l, rr)
    }
    case 'LIKE': {
      const x = first(v)
      // % and _ are wildcards, everything else (including backslash) is literal, like the reference.
      return typeof x === 'string' ? sql`${text} ILIKE ${x.replace(/\\/g, '\\\\')}` : FALSE
    }
    case 'CONTAINS': case 'STARTS_WITH': case 'ENDS_WITH': {
      const x = first(v)
      if (x === null) return FALSE
      const e = escapeLike(String(x))
      return sql`${text} ILIKE ${op === 'CONTAINS' ? `%${e}%` : op === 'STARTS_WITH' ? `${e}%` : `%${e}`}`
    }
    default: throw new FilterError(`Unsupported operator ${op}`)
  }
}

/** Null-safe SQL for NE / NOT_IN / IS_NOT on a plain column (true when no value matches the positive form). */
function negative(op: 'NE' | 'NOT_IN' | 'IS_NOT', r: Resolved, v: FilterValue): SQL {
  const col = r.column
  if (op === 'IS_NOT') {
    const x = first(v)
    return x === null ? isNotNull(col) : sql`${col} IS DISTINCT FROM ${x}`
  }
  const list = op === 'NE' && !Array.isArray(v) ? [v] : asList(v)
  if (list.length === 1 && op === 'NE') {
    const x = list[0]!
    return x === null ? isNotNull(col) : sql`${col} IS DISTINCT FROM ${value(col, x)}`
  }
  const nonNull = list.filter((x): x is Exclude<FilterScalar, null> => x !== null).map(x => value(col, x))
  const hasNull = list.some(x => x === null)
  if (!nonNull.length) return hasNull ? isNotNull(col) : TRUE
  const notIn = sql`${col} NOT IN (${sql.join(nonNull.map(x => sql`${x}`), sql`, `)})`
  return hasNull ? and(isNotNull(col), notIn)! : or(isNull(col), notIn)!
}

const NEG: Record<string, FilterOperator> = { NE: 'EQ', NOT_IN: 'IN', IS_NOT: 'IS' }

function compileNode(node: FilterNode, fields: FieldMap): SQL {
  if (node.kind !== 'cmp') {
    const parts = node.nodes.map(n => compileNode(n, fields))
    if (node.kind === 'and') return parts.length ? and(...parts)! : TRUE
    return parts.length ? or(...parts)! : FALSE
  }
  const r = resolve(fields, node.path)
  const base = NEG[node.op]
  if (base) return r.wrap ? not(r.wrap(positive(base, r, node.value))) : negative(node.op as 'NE' | 'NOT_IN' | 'IS_NOT', r, node.value)
  const cond = positive(node.op, r, node.value)
  return r.wrap ? r.wrap(cond) : cond
}

/** AST -> SQL condition (`undefined` when there is nothing to filter). Throws `FilterError` for unmapped paths/operators. */
export function compileFilter(node: FilterNode | null, fields: FieldMap): SQL | undefined {
  return node ? compileNode(node, fields) : undefined
}

export interface ListQueryConfig {
  fields: FieldMap
  /** Columns the free-text `keyword` searches (case-insensitive substring). */
  search?: AnyColumn[]
  /** Final sort key so paging is stable (usually the primary key). */
  tiebreak?: AnyColumn
}

export interface ListQuery {
  where: SQL | undefined
  orderBy: SQL[]
  limit: number
  offset: number
  page: number
  perPage: number
}

/** `ListOptions` -> the pieces of a Drizzle select: where, orderBy, limit, offset. */
export function listQuery(options: ListOptions<any, any> | undefined, config: ListQueryConfig): ListQuery {
  const { page, perPage, filter, where, keyword, orderBy } = withListDefaults(options)
  const parts: SQL[] = []
  const filterSql = compileFilter(toFilterNode({ filter, where }), config.fields)
  if (filterSql) parts.push(filterSql)
  const needle = keyword?.trim()
  if (needle && config.search?.length) {
    const pattern = `%${escapeLike(needle)}%`
    parts.push(or(...config.search.map(c => sql`${c}::text ILIKE ${pattern}`))!)
  }

  const order: SQL[] = []
  for (const [path, dir] of Object.entries(orderBy ?? {})) {
    if (dir !== 'asc' && dir !== 'desc') continue
    const r = resolve(config.fields, path)
    const expr = r.ci ? sql`lower(${r.column})` : sql`${r.column}`
    order.push(sql`${expr} ${dir === 'asc' ? sql`asc` : sql`desc`} nulls last`)
  }
  if (config.tiebreak) order.push(asc(config.tiebreak))

  return { where: parts.length ? and(...parts) : undefined, orderBy: order, limit: perPage, offset: pageOffset(page, perPage), page, perPage }
}

/**
 * `coerceFilter` for `listOptionsFromQuery`: query strings carry no types, so turn each filter value into what its
 * column holds (numbers, booleans). Dates stay ISO strings (the compiler converts them), text stays text.
 * Unmapped paths are left alone; the compiler rejects them.
 */
export function queryCoercer(fields: FieldMap) {
  const num = (v: string) => (v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v)
  const bool = (v: string) => (v === 'true' || v === '1' ? true : v === 'false' || v === '0' ? false : v)
  return (path: string, value: string | null | string[]): unknown => {
    const f = fields[path]
    if (!f || value === null) return value
    const type = (isColumn(f) ? f : f.column).dataType
    const fn: ((v: string) => string | number | boolean) | null = type === 'number' ? num : type === 'boolean' ? bool : null
    if (!fn) return value
    return Array.isArray(value) ? value.map(fn) : fn(value)
  }
}
