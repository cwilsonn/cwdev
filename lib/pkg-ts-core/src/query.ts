import qs from 'qs'
import { normalizeOperator, type FilterGroup, type FilterOperator, type FilterRule, FILTER_OPERATORS } from './filter.ts'
import type { ListOptions, SortDirection } from './list.ts'

/**
 * Wire format for `ListOptions` in a URL query string. qs-compatible bracket notation, the same
 * convention Express/Nest parse by default:
 *
 *   ?page=2&perPage=25&keyword=ada&orderBy[name]=asc&orderBy[age]=desc
 *    &filter[role]=admin&filter[status][]=a&filter[status][]=b&filter[deletedAt]&select[]=id&select[]=name
 *    &filter[age][GT]=30&filter[org][slug]=acme
 *    &where[OR][0][field]=name&where[OR][0][operator]=LIKE&where[OR][0][value]=ad%25
 *
 * `filter[x]` with no `=` is `null` (qs strictNullHandling). Query strings carry no types, so on
 * the way back page/perPage are numbers and every filter value is a string (or null / string[]):
 * the server coerces per field, or passes `coerceFilter`. Rule groups (`where`) use indexed arrays
 * because their entries are objects. Never use client-supplied filters for authorization: add
 * mandatory constraints (tenant, owner) in server code.
 */
export interface ParsedListQuery {
  page?: number
  perPage?: number
  keyword?: string
  orderBy?: Record<string, SortDirection>
  /** Leaves are strings / null / string[] (or whatever `coerceFilter` returns); relations and operator maps nest. */
  filter?: Record<string, unknown>
  where?: FilterGroup
  select?: string[]
}

export interface ListQueryParseOptions {
  /**
   * Turn a raw filter value into a typed one, e.g. `(f, v) => f === 'age' ? Number(v) : v`.
   * `field` is the dotted path (`org.created`); `operator` is set for operator maps and rules.
   */
  coerceFilter?: (field: string, value: string | null | string[], operator?: FilterOperator) => unknown
  /** Max entries accepted per array / object (guards hostile URLs). Default 100. */
  limit?: number
}

const STRINGIFY = { encodeValuesOnly: true, arrayFormat: 'brackets', strictNullHandling: true, skipNulls: false } as const
const STRINGIFY_INDEXED = { ...STRINGIFY, arrayFormat: 'indices' } as const


type Coerce = ListQueryParseOptions['coerceFilter']
const OPERATOR_TOKENS: ReadonlySet<string> = new Set(FILTER_OPERATORS)
const MAX_NEST = 6

function leaf(v: unknown): string | null | string[] | undefined {
  if (v === null || typeof v === 'string') return v
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string')
  return undefined
}

function sanitizeFilter(input: Record<string, unknown>, prefix: string, depth: number, limit: number, coerce: Coerce): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (depth > MAX_NEST) return out
  for (const [key, value] of Object.entries(input).slice(0, limit)) {
    const path = prefix ? `${prefix}.${key}` : key
    const direct = leaf(value)
    if (direct !== undefined) {
      out[key] = coerce ? coerce(path, direct) : direct
    } else if (isRecord(value)) {
      const keys = Object.keys(value)
      if (keys.length && keys.every(k => OPERATOR_TOKENS.has(k))) {
        // Operator map: `{ GT: '30' }`; coerce each operand with its operator.
        const ops: Record<string, unknown> = {}
        for (const [op, operand] of Object.entries(value).slice(0, limit)) {
          const l = leaf(operand)
          if (l !== undefined) ops[op] = coerce ? coerce(path, l, op as FilterOperator) : l
        }
        if (Object.keys(ops).length) out[key] = ops
      } else {
        const nested = sanitizeFilter(value, path, depth + 1, limit, coerce)
        if (Object.keys(nested).length) out[key] = nested
      }
    }
  }
  return out
}

function entriesOf(v: unknown, limit: number): unknown[] {
  // qs turns indices beyond arrayLimit into an object with numeric keys.
  return (Array.isArray(v) ? v : isRecord(v) ? Object.values(v) : []).slice(0, limit)
}

function sanitizeGroup(input: Record<string, unknown>, depth: number, limit: number, coerce: Coerce): FilterGroup {
  const group: FilterGroup = {}
  if (depth > MAX_NEST) return group
  for (const key of ['AND', 'OR'] as const) {
    const entries: (FilterRule | FilterGroup)[] = []
    for (const entry of entriesOf(input[key], limit)) {
      if (!isRecord(entry)) continue
      if (typeof entry.field === 'string' && typeof entry.operator === 'string') {
        const raw = leaf(entry.value)
        const op = normalizeOperator(entry.operator)
        const value = raw === undefined ? null : coerce ? coerce(entry.field, raw, op) : raw
        // An unknown operator is kept as written so evaluation fails loudly (a silently dropped rule would widen the result).
        entries.push({ field: entry.field, operator: entry.operator, value: value as FilterRule['value'] })
      } else {
        const nested = sanitizeGroup(entry, depth + 1, limit, coerce)
        if (nested.AND?.length || nested.OR?.length) entries.push(nested)
      }
    }
    if (entries.length) group[key] = entries
  }
  return group
}

/** Serialise options; undefined values and empty `keyword`/`select`/`orderBy`/`filter` are omitted. Returns no leading `?`. */
export function listOptionsToQuery(options: ListOptions<any, any> = {}): string {
  const { page, perPage, keyword, orderBy, filter, where, select } = options
  const out: Record<string, unknown> = {}
  if (page !== undefined) out.page = page
  if (perPage !== undefined) out.perPage = perPage
  if (keyword) out.keyword = keyword
  if (orderBy && Object.keys(orderBy).length) out.orderBy = orderBy
  if (filter) {
    const f = Object.fromEntries(Object.entries(filter as Record<string, unknown>).filter(([, v]) => v !== undefined))
    if (Object.keys(f).length) out.filter = f
  }
  if (select?.length) out.select = select
  const main = qs.stringify(out, STRINGIFY)
  // Rule entries are objects: bracket-style `[]` would split one rule into several array items.
  const rules = where && (where.AND?.length || where.OR?.length) ? qs.stringify({ where }, STRINGIFY_INDEXED) : ''
  return [main, rules].filter(Boolean).join('&')
}

function toInt(v: unknown): number | undefined {
  if (typeof v !== 'string' || v.trim() === '') return undefined
  const n = Number(v)
  return Number.isInteger(n) ? n : undefined
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/**
 * Parse a query string (with or without `?`), `URLSearchParams`, or an already-parsed nested object
 * (Express `req.query`). Unknown keys, malformed values and nested objects deeper than one level
 * are dropped rather than rejected. Never throws on hostile input.
 */
export function listOptionsFromQuery(
  input: string | URLSearchParams | Record<string, unknown>,
  { coerceFilter, limit = 100 }: ListQueryParseOptions = {},
): ParsedListQuery {
  const raw: Record<string, unknown> = typeof input === 'string' || input instanceof URLSearchParams
    ? qs.parse(String(input), { ignoreQueryPrefix: true, strictNullHandling: true, depth: 8, arrayLimit: limit, parameterLimit: limit * 4 })
    : input

  const result: ParsedListQuery = {}
  const page = toInt(raw.page)
  if (page !== undefined) result.page = page
  const perPage = toInt(raw.perPage)
  if (perPage !== undefined) result.perPage = perPage
  if (typeof raw.keyword === 'string' && raw.keyword !== '') result.keyword = raw.keyword

  if (isRecord(raw.orderBy)) {
    const order: Record<string, SortDirection> = {}
    for (const [k, v] of Object.entries(raw.orderBy).slice(0, limit)) {
      const dir = typeof v === 'string' ? v.toLowerCase() : ''
      if (dir === 'asc' || dir === 'desc') order[k] = dir
    }
    if (Object.keys(order).length) result.orderBy = order
  }

  if (isRecord(raw.filter)) {
    const filter = sanitizeFilter(raw.filter, '', 0, limit, coerceFilter)
    if (Object.keys(filter).length) result.filter = filter
  }

  if (isRecord(raw.where)) {
    const where = sanitizeGroup(raw.where, 0, limit, coerceFilter)
    if (where.AND?.length || where.OR?.length) result.where = where
  }

  const select = typeof raw.select === 'string' ? [raw.select] : Array.isArray(raw.select) ? raw.select : []
  const fields = select.filter((x): x is string => typeof x === 'string' && x !== '').slice(0, limit)
  if (fields.length) result.select = fields

  return result
}
