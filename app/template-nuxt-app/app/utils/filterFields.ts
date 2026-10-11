import { normalizeOperator, type FilterOperator, type FilterRule } from '@cw/pkg-ts-core'

export type FieldType = 'text' | 'enum' | 'number' | 'date'

export interface FilterField {
  key: string
  label: string
  type: FieldType
  /** Fixed choices for enum fields (or number fields shown as a dropdown). */
  options?: { label: string, value: string | number }[]
}

export interface OperatorChoice { op: FilterOperator, label: string, /** no value input (compares with null) */ valueless?: boolean, /** value is a list */ multi?: boolean }

const EMPTY: OperatorChoice[] = [
  { op: 'IS', label: 'is empty', valueless: true },
  { op: 'IS_NOT', label: 'is not empty', valueless: true },
]

export const OPERATORS: Record<FieldType, OperatorChoice[]> = {
  text: [
    { op: 'CONTAINS', label: 'contains' }, { op: 'STARTS_WITH', label: 'starts with' }, { op: 'ENDS_WITH', label: 'ends with' },
    { op: 'EQ', label: 'is' }, { op: 'NE', label: 'is not' }, ...EMPTY,
  ],
  enum: [
    { op: 'EQ', label: 'is' }, { op: 'NE', label: 'is not' },
    { op: 'IN', label: 'is any of', multi: true }, { op: 'NOT_IN', label: 'is none of', multi: true }, ...EMPTY,
  ],
  number: [
    { op: 'EQ', label: '=' }, { op: 'NE', label: '≠' }, { op: 'GT', label: '>' }, { op: 'GTE', label: '≥' }, { op: 'LT', label: '<' }, { op: 'LTE', label: '≤' },
  ],
  date: [
    { op: 'EQ', label: 'on' }, { op: 'LT', label: 'before' }, { op: 'GT', label: 'after' },
    { op: 'LTE', label: 'on or before' }, { op: 'GTE', label: 'on or after' }, ...EMPTY,
  ],
}

export const operatorLabel = (type: FieldType, op: string): string =>
  OPERATORS[type].find(o => o.op === normalizeOperator(op))?.label ?? op

/** Plain-language summary of a rule, for chips and the "what am I looking at" line. */
export function describeRule(fields: FilterField[], rule: FilterRule): string {
  const field = fields.find(f => f.key === rule.field)
  const type = field?.type ?? 'text'
  const choice = OPERATORS[type].find(o => o.op === normalizeOperator(String(rule.operator)))
  const show = (v: unknown) => field?.options?.find(o => String(o.value) === String(v))?.label ?? String(v)
  const value = choice?.valueless ? '' : Array.isArray(rule.value) ? rule.value.map(show).join(', ') : show(rule.value)
  return `${field?.label ?? rule.field} ${choice?.label ?? rule.operator} ${value}`.trim()
}
