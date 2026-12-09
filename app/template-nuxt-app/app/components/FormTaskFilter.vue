<script setup lang="ts">
import type { FilterGroup, FilterRule } from '@cwdev/pkg-ts-core'
import { normalizeOperator } from '@cwdev/pkg-ts-core'
import { OPERATORS, describeRule, type FilterField } from '~/utils/filterFields'

/**
 * A small rule builder over the shared filter vocabulary. The model is a flat `where` group:
 * `match = all` -> `{ AND: [...] }`, `match = any` -> `{ OR: [...] }`. Nested groups written elsewhere (a link, a preset)
 * are shown as one read-only chip and survive edits to the rest.
 */
const where = defineModel<FilterGroup | undefined>('where')
const props = defineProps<{ fields: FilterField[] }>()

type Entry = FilterRule | FilterGroup
// Typed so USelect infers the 'all' | 'any' union rather than string.
const matchItems: { label: string, value: 'all' | 'any' }[] = [{ label: 'all', value: 'all' }, { label: 'any', value: 'any' }]
const match = computed<'all' | 'any'>(() => (where.value?.OR?.length && !where.value?.AND?.length ? 'any' : 'all'))
const entries = computed<Entry[]>(() => (match.value === 'any' ? where.value?.OR : where.value?.AND) ?? [])
const isRule = (e: Entry): e is FilterRule => 'field' in e

function commit(next: Entry[], mode = match.value) {
  where.value = next.length ? (mode === 'any' ? { OR: next } : { AND: next }) : undefined
}
function update(i: number, patch: Partial<FilterRule>) {
  const list = [...entries.value]
  list[i] = { ...(list[i] as FilterRule), ...patch }
  commit(list)
}
function changeField(i: number, key: string) {
  const type = props.fields.find(f => f.key === key)?.type ?? 'text'
  const first = OPERATORS[type][0]!
  update(i, { field: key, operator: first.op, value: first.valueless ? null : first.multi ? [] : '' })
}
function changeOperator(i: number, op: string) {
  const rule = entries.value[i] as FilterRule
  const type = props.fields.find(f => f.key === rule.field)?.type ?? 'text'
  const choice = OPERATORS[type].find(o => o.op === op)!
  const value = choice.valueless ? null : choice.multi ? (Array.isArray(rule.value) ? rule.value : []) : (Array.isArray(rule.value) ? (rule.value[0] ?? '') : (rule.value ?? ''))
  update(i, { operator: op, value })
}
const add = () => commit([...entries.value, { field: props.fields[0]!.key, operator: 'CONTAINS', value: '' }])
const remove = (i: number) => commit(entries.value.filter((_, idx) => idx !== i))
const fieldOf = (key: string) => props.fields.find(f => f.key === key)
const choiceOf = (rule: FilterRule) => OPERATORS[fieldOf(rule.field)?.type ?? 'text'].find(o => o.op === normalizeOperator(String(rule.operator)))
const asString = (v: FilterRule['value']) => (v === null || v === undefined || Array.isArray(v) ? '' : String(v))
const toNumber = (field: FilterField | undefined, v: string | number) => (field?.type === 'number' ? Number(v) : v)
</script>

<template>
  <div class="space-y-2" data-testid="filter-builder">
    <div class="flex flex-wrap items-center gap-2 text-sm">
      <span class="text-muted">Match</span>
      <USelect :model-value="match" :items="matchItems" size="sm" class="w-24" data-testid="match-mode" @update:model-value="(m: 'all' | 'any') => commit(entries, m)" />
      <span class="text-muted">of these rules</span>
      <UButton label="Add rule" icon="i-lucide-plus" size="xs" color="neutral" variant="outline" data-testid="add-rule" @click="add" />
    </div>

    <div v-for="(e, i) in entries" :key="i" class="flex flex-wrap items-center gap-2" data-testid="rule-row">
      <template v-if="isRule(e)">
        <USelect :model-value="e.field" :items="fields.map(f => ({ label: f.label, value: f.key }))" size="sm" class="w-36" @update:model-value="(k: string) => changeField(i, k)" />
        <USelect :model-value="choiceOf(e)?.op" :items="OPERATORS[fieldOf(e.field)?.type ?? 'text'].map(o => ({ label: o.label, value: o.op }))" size="sm" class="w-36" @update:model-value="(o: string) => changeOperator(i, o)" />
        <template v-if="!choiceOf(e)?.valueless">
          <USelectMenu
            v-if="choiceOf(e)?.multi"
            :model-value="Array.isArray(e.value) ? e.value.map(String) : []"
            :items="(fieldOf(e.field)?.options ?? []).map(o => ({ label: o.label, value: String(o.value) }))"
            value-key="value"
            multiple
            size="sm"
            class="w-48"
            placeholder="Pick values"
            @update:model-value="(v: string[]) => update(i, { value: v.map(x => toNumber(fieldOf(e.field), x) as string) })"
          />
          <USelect
            v-else-if="fieldOf(e.field)?.options"
            :model-value="asString(e.value)"
            :items="fieldOf(e.field)!.options!.map(o => ({ label: o.label, value: String(o.value) }))"
            size="sm"
            class="w-48"
            @update:model-value="(v: string) => update(i, { value: toNumber(fieldOf(e.field), v) as string })"
          />
          <UInput
            v-else
            :model-value="asString(e.value)"
            :type="fieldOf(e.field)?.type === 'date' ? 'date' : fieldOf(e.field)?.type === 'number' ? 'number' : 'text'"
            size="sm"
            class="w-48"
            data-1p-ignore
            @update:model-value="(v: string) => update(i, { value: toNumber(fieldOf(e.field), v) as string })"
          />
        </template>
      </template>
      <UBadge v-else label="Grouped rule (from a link)" color="neutral" variant="subtle" />
      <UButton icon="i-lucide-x" size="xs" color="neutral" variant="ghost" aria-label="Remove rule" @click="remove(i)" />
    </div>

    <p v-if="entries.length" class="text-xs text-muted" data-testid="rule-summary">
      {{ entries.filter(isRule).map(r => describeRule(fields, r)).join(match === 'any' ? '  OR  ' : '  AND  ') }}
    </p>
  </div>
</template>
