/**
 * List contract shared by servers, HTTP clients and local (browser) adapters.
 *
 * A list endpoint or adapter takes `ListOptions` and returns `ListResponse`.
 * `applyListOptions` is the executable specification of those semantics over an
 * in-memory array: adapters (SQL, Dexie, ...) must return what it returns.
 */
export type SortDirection = 'asc' | 'desc'

/** Column -> direction map, e.g. `{ createdAt: 'desc', name: 'asc' }`. Key order is sort priority. */
export type OrderBy<T extends object = Record<string, unknown>> = Partial<Record<string & keyof T, SortDirection>>

export interface ListOptions<
  T extends object = Record<string, unknown>,
  TFilter extends object = Partial<Record<string & keyof T, unknown>>,
> {
  /** 1-based page number. */
  page?: number
  perPage?: number
  orderBy?: OrderBy<T>
  /**
   * Structured field filters, AND-ed together. A scalar means equality, an array means "one of",
   * `null` means "is null". Undefined values are ignored.
   */
  filter?: TFilter
  /** Free-text search term; case-insensitive substring match over the searchable fields. */
  keyword?: string | null
  /** Projection: restrict the returned fields. */
  select?: (string & keyof T)[]
}

export interface ListResponse<T> {
  items: T[]
  /** Rows matching filter/keyword across all pages. */
  totalCount: number
  page: number
  perPage: number
}

export const DEFAULT_PER_PAGE = 20
export const MAX_PER_PAGE = 500

/** Options with `page`/`perPage` resolved: page >= 1, 1 <= perPage <= MAX_PER_PAGE (defaults 1 / 20). */
export function withListDefaults<T extends object, F extends object>(
  options?: ListOptions<T, F>,
): ListOptions<T, F> & { page: number; perPage: number } {
  const perPage = clampInt(options?.perPage, DEFAULT_PER_PAGE, 1, MAX_PER_PAGE)
  const page = clampInt(options?.page, 1, 1, Number.MAX_SAFE_INTEGER)
  return { ...options, page, perPage }
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(value)))
}

/** Zero-based row offset of a page. */
export function pageOffset(page: number, perPage: number): number {
  return (Math.max(1, Math.trunc(page)) - 1) * perPage
}

/** Number of pages for `totalCount` rows (0 rows -> 0 pages). */
export function pageCount(totalCount: number, perPage: number): number {
  return perPage > 0 ? Math.ceil(totalCount / perPage) : 0
}

export function emptyListResponse<T>(options?: ListOptions<any, any>): ListResponse<T> {
  const { page, perPage } = withListDefaults(options)
  return { items: [], totalCount: 0, page, perPage }
}

export interface ApplyListOptionsConfig<T> {
  /** Fields the `keyword` is matched against. Default: every own field holding a string. */
  searchFields?: readonly (string & keyof T)[]
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: false })

/** Compare two column values ascending; null/undefined sort after everything else (both directions). */
function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (a instanceof Date) a = a.getTime()
  if (b instanceof Date) b = b.getTime()
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  return collator.compare(String(a), String(b))
}

function matchesFilter(row: Record<string, unknown>, filter: Record<string, unknown>): boolean {
  for (const [key, expected] of Object.entries(filter)) {
    if (expected === undefined) continue
    const actual = row[key] ?? null
    if (Array.isArray(expected)) {
      if (!expected.some(e => (e ?? null) === actual)) return false
    } else if ((expected ?? null) !== actual) {
      return false
    }
  }
  return true
}

function matchesKeyword(row: Record<string, unknown>, needle: string, fields: readonly string[] | undefined): boolean {
  const keys = fields ?? Object.keys(row).filter(k => typeof row[k] === 'string')
  return keys.some(k => {
    const v = row[k]
    return v !== null && v !== undefined && String(v).toLowerCase().includes(needle)
  })
}

/**
 * Reference implementation of `ListOptions` over an array: filter, keyword, sort, count, page, project.
 * Does not mutate `rows`. `totalCount` is counted after filter/keyword and before paging.
 */
export function applyListOptions<T extends object>(
  rows: readonly T[],
  options?: ListOptions<T, any>,
  config: ApplyListOptionsConfig<T> = {},
): ListResponse<T> {
  const { page, perPage, filter, keyword, orderBy, select } = withListDefaults(options)
  const needle = keyword?.trim().toLowerCase()

  let matched = rows.filter((row) => {
    const rec = row as Record<string, unknown>
    if (filter && !matchesFilter(rec, filter as Record<string, unknown>)) return false
    if (needle && !matchesKeyword(rec, needle, config.searchFields)) return false
    return true
  })

  const order = Object.entries(orderBy ?? {}).filter(([, d]) => d === 'asc' || d === 'desc') as [string, SortDirection][]
  if (order.length) {
    matched = [...matched].sort((a, b) => {
      for (const [key, dir] of order) {
        const av = (a as Record<string, unknown>)[key] ?? null
        const bv = (b as Record<string, unknown>)[key] ?? null
        if (av === null || bv === null) {
          if (av === bv) continue
          return av === null ? 1 : -1
        }
        const c = compareValues(av, bv)
        if (c !== 0) return dir === 'asc' ? c : -c
      }
      return 0
    })
  }

  const start = pageOffset(page, perPage)
  let items = matched.slice(start, start + perPage)
  if (select?.length) {
    items = items.map(row => Object.fromEntries(select.filter(k => k in row).map(k => [k, (row as Record<string, unknown>)[k]])) as T)
  }
  return { items, totalCount: matched.length, page, perPage }
}
