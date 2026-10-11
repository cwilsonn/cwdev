import qs from 'qs'
import type { ListOptions, SortDirection } from './list.ts'

/**
 * Wire format for `ListOptions` in a URL query string. qs-compatible bracket notation, the same
 * convention Express/Nest parse by default:
 *
 *   ?page=2&perPage=25&keyword=ada&orderBy[name]=asc&orderBy[age]=desc
 *    &filter[role]=admin&filter[status][]=a&filter[status][]=b&filter[deletedAt]&select[]=id&select[]=name
 *
 * `filter[x]` with no `=` is `null` (qs strictNullHandling). Query strings carry no types, so on
 * the way back page/perPage are numbers and every filter value is a string (or null / string[]):
 * the server coerces per field, or passes `coerceFilter`.
 */
export interface ParsedListQuery {
  page?: number
  perPage?: number
  keyword?: string
  orderBy?: Record<string, SortDirection>
  filter?: Record<string, string | null | string[]>
  select?: string[]
}

export interface ListQueryParseOptions {
  /** Turn a raw filter value into a typed one, e.g. `(k, v) => k === 'age' ? Number(v) : v`. */
  coerceFilter?: (field: string, value: string | null | string[]) => unknown
  /** Max entries accepted per array / object (guards hostile URLs). Default 100. */
  limit?: number
}

const STRINGIFY = { encodeValuesOnly: true, arrayFormat: 'brackets', strictNullHandling: true, skipNulls: false } as const

/** Serialise options; undefined values and empty `keyword`/`select`/`orderBy`/`filter` are omitted. Returns no leading `?`. */
export function listOptionsToQuery(options: ListOptions<any, any> = {}): string {
  const { page, perPage, keyword, orderBy, filter, select } = options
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
  return qs.stringify(out, STRINGIFY)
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
    ? qs.parse(String(input), { ignoreQueryPrefix: true, strictNullHandling: true, depth: 2, arrayLimit: limit, parameterLimit: limit * 4 })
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
    const filter: Record<string, string | null | string[]> = {}
    for (const [k, v] of Object.entries(raw.filter).slice(0, limit)) {
      if (v === null || typeof v === 'string') filter[k] = v
      else if (Array.isArray(v)) filter[k] = v.filter((x): x is string => typeof x === 'string').slice(0, limit)
    }
    if (Object.keys(filter).length) {
      result.filter = coerceFilter
        ? Object.fromEntries(Object.entries(filter).map(([k, v]) => [k, coerceFilter(k, v)])) as typeof filter
        : filter
    }
  }

  const select = typeof raw.select === 'string' ? [raw.select] : Array.isArray(raw.select) ? raw.select : []
  const fields = select.filter((x): x is string => typeof x === 'string' && x !== '').slice(0, limit)
  if (fields.length) result.select = fields

  return result
}
