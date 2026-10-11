/**
 * Filter vocabulary for list queries: one canonical AST (`FilterNode`) that every consumer compiles
 * from: the in-memory reference evaluator below, the Dexie adapter (through `applyListOptions`), and
 * server-side SQL translators. Three ways to write a filter, all combined with AND:
 *
 *  1. the simple map          `filter: { role: 'admin', status: ['a', 'b'], deletedAt: null }`
 *  2. operator maps/relations `filter: { age: { GT: 30, LT: 50 }, org: { slug: 'acme' } }`
 *  3. rule groups with OR     `where: { OR: [{ field: 'name', operator: 'LIKE', value: 'ad%' }, { AND: [...] }] }`
 *
 * Operator tokens follow the echosys convention (aliases such as `=`, `!=`, `IS NOT` are accepted in rules).
 */

export const FILTER_OPERATORS = [
  'EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'IN', 'NOT_IN',
  'LIKE', 'CONTAINS', 'STARTS_WITH', 'ENDS_WITH', 'IS', 'IS_NOT',
] as const
export type FilterOperator = (typeof FILTER_OPERATORS)[number]

const OPERATOR_SET: ReadonlySet<string> = new Set(FILTER_OPERATORS)
const ALIASES: Record<string, FilterOperator> = {
  '=': 'EQ', '==': 'EQ', '!=': 'NE', '<>': 'NE', '>': 'GT', '>=': 'GTE', '<': 'LT', '<=': 'LTE',
}

/** Canonical token for an operator written in any accepted spelling (`'is not'`, `'NOT IN'`, `'!='`), or undefined. */
export function normalizeOperator(input: string): FilterOperator | undefined {
  const trimmed = input.trim()
  if (ALIASES[trimmed]) return ALIASES[trimmed]
  const token = trimmed.toUpperCase().replace(/[\s-]+/g, '_')
  return OPERATOR_SET.has(token) ? (token as FilterOperator) : undefined
}

export type FilterScalar = string | number | boolean | Date | null
export type FilterValue = FilterScalar | FilterScalar[]
/** `{ GT: 30, LT: 50 }`. Keys must be canonical upper-case tokens to be read as operators. */
export type FilterOperatorMap = Partial<Record<FilterOperator, FilterValue>>

type Primitive = string | number | boolean | bigint | symbol | Date | null | undefined

/**
 * Typed filter map for a row type `T`: a value (equality, array = one of), an operator map, or for
 * object/array-of-object fields a nested map (`org: { slug: 'acme' }`).
 */
export type ListFilter<T extends object> = {
  [K in keyof T]?: unknown extends T[K]
    ? FilterValue | FilterOperatorMap | { [field: string]: unknown }
    : NonNullable<T[K]> extends Primitive
    ? FilterValue | FilterOperatorMap
    : NonNullable<T[K]> extends readonly (infer E)[]
      ? E extends object ? ListFilter<E> | FilterValue | FilterOperatorMap : FilterValue | FilterOperatorMap
      : NonNullable<T[K]> extends object ? ListFilter<NonNullable<T[K]>> | FilterOperatorMap : FilterValue | FilterOperatorMap
}

/** Dotted field path, e.g. `org.slug`. Arrays on the way (to-many relations) match when any element does. */
export interface FilterRule {
  field: string
  /** Canonical token or an alias (`=`, `!=`, `<`, `>=`, `IS NOT`, `not in`...). */
  operator: FilterOperator | (string & {})
  value?: FilterValue
}

/** Every `AND` entry must match; when `OR` is given at least one of its entries must match too. Entries may nest. */
export interface FilterGroup {
  AND?: (FilterRule | FilterGroup)[]
  OR?: (FilterRule | FilterGroup)[]
}

export type FilterNode =
  | { kind: 'and' | 'or', nodes: FilterNode[] }
  | { kind: 'cmp', path: string, op: FilterOperator, value: FilterValue }

export class FilterError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FilterError'
  }
}

const MAX_DEPTH = 8

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date)
}

function isOperatorMap(v: Record<string, unknown>): boolean {
  const keys = Object.keys(v)
  return keys.length > 0 && keys.every(k => OPERATOR_SET.has(k))
}

function asScalar(v: unknown, where: string): FilterScalar {
  if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v instanceof Date) return v
  throw new FilterError(`Unsupported filter value at ${where}`)
}

function asValue(v: unknown, where: string): FilterValue {
  return Array.isArray(v) ? v.map(x => asScalar(x, where)) : asScalar(v, where)
}

function mapToNodes(map: Record<string, unknown>, prefix: string, depth: number, out: FilterNode[]): void {
  if (depth > MAX_DEPTH) throw new FilterError('Filter is nested too deeply')
  for (const [key, raw] of Object.entries(map)) {
    if (raw === undefined) continue
    const path = prefix ? `${prefix}.${key}` : key
    if (isPlainObject(raw)) {
      if (isOperatorMap(raw)) {
        for (const [op, value] of Object.entries(raw)) {
          if (value === undefined) continue
          out.push({ kind: 'cmp', path, op: op as FilterOperator, value: asValue(value, path) })
        }
      } else {
        mapToNodes(raw, path, depth + 1, out)
      }
    } else if (Array.isArray(raw)) {
      out.push({ kind: 'cmp', path, op: 'IN', value: asValue(raw, path) })
    } else {
      out.push({ kind: 'cmp', path, op: 'EQ', value: asScalar(raw, path) })
    }
  }
}

function ruleToNode(entry: FilterRule | FilterGroup, depth: number): FilterNode {
  if (depth > MAX_DEPTH) throw new FilterError('Filter groups are nested too deeply')
  if ('field' in entry) {
    const op = normalizeOperator(String(entry.operator))
    if (!op) throw new FilterError(`Unknown filter operator "${String(entry.operator)}"`)
    return { kind: 'cmp', path: entry.field, op, value: asValue(entry.value ?? null, entry.field) }
  }
  return groupToNode(entry, depth + 1)
}

function groupToNode(group: FilterGroup, depth: number): FilterNode {
  const nodes: FilterNode[] = (group.AND ?? []).map(e => ruleToNode(e, depth))
  if (group.OR?.length) nodes.push({ kind: 'or', nodes: group.OR.map(e => ruleToNode(e, depth)) })
  return { kind: 'and', nodes }
}

/**
 * Compile `filter` and `where` into one AST (`null` when there is nothing to filter).
 * Throws `FilterError` for unknown operators, unsupported values or absurd nesting; callers decide
 * whether that is a 400 or a bug.
 */
export function toFilterNode(options: { filter?: object | null, where?: FilterGroup | null }): FilterNode | null {
  const nodes: FilterNode[] = []
  if (options.filter) mapToNodes(options.filter as Record<string, unknown>, '', 0, nodes)
  if (options.where) nodes.push(groupToNode(options.where, 0))
  const nonEmpty = nodes.filter(n => n.kind === 'cmp' || n.nodes.length)
  if (!nonEmpty.length) return null
  return nonEmpty.length === 1 ? nonEmpty[0]! : { kind: 'and', nodes: nonEmpty }
}

// ---- reference evaluation -------------------------------------------------------------------

/** Every value at a dotted path; arrays on the way fan out; missing => [null]. */
function valuesAt(row: unknown, path: string): unknown[] {
  let current: unknown[] = [row]
  for (const segment of path.split('.')) {
    const next: unknown[] = []
    for (const item of current) {
      if (Array.isArray(item)) {
        for (const el of item) next.push(isPlainObject(el) ? el[segment] : undefined)
      } else if (isPlainObject(item) || (typeof item === 'object' && item !== null)) {
        next.push((item as Record<string, unknown>)[segment])
      } else {
        next.push(undefined)
      }
    }
    current = next
  }
  const flat = current.flatMap(v => (Array.isArray(v) ? v : [v])).map(v => v ?? null)
  return flat.length ? flat : [null]
}

/** First value at a dotted path (`assignee.team`), or null. Used for sorting; filters fan out over arrays instead. */
export function getPath(row: unknown, path: string): unknown {
  return valuesAt(row, path)[0] ?? null
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: false })

function toTime(v: unknown): number | undefined {
  if (v instanceof Date) return v.getTime()
  if (typeof v === 'string') {
    const t = Date.parse(v)
    return Number.isNaN(t) ? undefined : t
  }
  return undefined
}

/** Compare for ordering; Date vs ISO-string compares as time. undefined = not comparable. */
export function compareValues(a: unknown, b: unknown): number | undefined {
  if (a === null || b === null || a === undefined || b === undefined) return undefined
  if (a instanceof Date || b instanceof Date) {
    const ta = toTime(a) ?? (typeof a === 'number' ? a : undefined)
    const tb = toTime(b) ?? (typeof b === 'number' ? b : undefined)
    return ta === undefined || tb === undefined ? undefined : Math.sign(ta - tb)
  }
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b)
  return undefined
}

function equals(a: unknown, b: unknown): boolean {
  if (a === null || b === null) return a === b
  if (a instanceof Date || b instanceof Date) return compareValues(a, b) === 0
  return a === b
}

function likeToRegExp(pattern: string): RegExp {
  const source = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')
  return new RegExp(`^${source}$`, 'is')
}

const NEGATED: Partial<Record<FilterOperator, FilterOperator>> = { NE: 'EQ', NOT_IN: 'IN', IS_NOT: 'IS' }

function positive(op: FilterOperator, actual: unknown, expected: FilterValue): boolean {
  const list = Array.isArray(expected) ? expected : [expected]
  const text = (v: unknown) => String(v).toLowerCase()
  switch (op) {
    case 'EQ': return Array.isArray(expected) ? list.some(e => equals(actual, e)) : equals(actual, expected)
    case 'IN': return list.some(e => equals(actual, e))
    case 'IS': return expected === null ? actual === null : actual === expected
    case 'GT': { const c = compareValues(actual, list[0]); return c !== undefined && c > 0 }
    case 'GTE': { const c = compareValues(actual, list[0]); return c !== undefined && c >= 0 }
    case 'LT': { const c = compareValues(actual, list[0]); return c !== undefined && c < 0 }
    case 'LTE': { const c = compareValues(actual, list[0]); return c !== undefined && c <= 0 }
    case 'LIKE': return actual !== null && typeof list[0] === 'string' && likeToRegExp(list[0]).test(String(actual))
    case 'CONTAINS': return actual !== null && list[0] != null && text(actual).includes(text(list[0]))
    case 'STARTS_WITH': return actual !== null && list[0] != null && text(actual).startsWith(text(list[0]))
    case 'ENDS_WITH': return actual !== null && list[0] != null && text(actual).endsWith(text(list[0]))
    default: return false
  }
}

function matchCmp(row: unknown, path: string, op: FilterOperator, expected: FilterValue): boolean {
  const actuals = valuesAt(row, path)
  const base = NEGATED[op]
  // Negative operators hold when NO value matches the positive form (so a to-many relation is "none of").
  if (base) return !actuals.some(a => positive(base, a, expected))
  return actuals.some(a => positive(op, a, expected))
}

/** Evaluate an AST against one row (`null` node = everything matches). */
export function matchFilterNode(row: unknown, node: FilterNode | null): boolean {
  if (!node) return true
  if (node.kind === 'cmp') return matchCmp(row, node.path, node.op, node.value)
  return node.kind === 'and' ? node.nodes.every(n => matchFilterNode(row, n)) : node.nodes.some(n => matchFilterNode(row, n))
}
