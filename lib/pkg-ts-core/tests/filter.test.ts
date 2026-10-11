import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FilterError, applyListOptions, matchFilterNode, normalizeOperator, toFilterNode, type ListOptions } from '../src/index.ts'

interface Row { id: number, name: string, age: number | null, role: string | null, created: Date, org?: { slug: string, tier: number }, tags?: { name: string }[] }
const rows: Row[] = [
  { id: 1, name: 'Ada Lovelace', age: 36, role: 'admin', created: new Date('2024-01-03'), org: { slug: 'acme', tier: 2 }, tags: [{ name: 'math' }, { name: 'code' }] },
  { id: 2, name: 'alan turing', age: 41, role: 'user', created: new Date('2024-01-01'), org: { slug: 'acme', tier: 2 }, tags: [{ name: 'code' }] },
  { id: 3, name: 'Grace Hopper', age: null, role: 'admin', created: new Date('2024-01-02'), org: { slug: 'navy', tier: 1 } },
  { id: 4, name: 'Edsger Dijkstra', age: 72, role: null, created: new Date('2024-01-04') },
  { id: 5, name: '100% Real_Name', age: 36, role: 'user', created: new Date('2024-01-05'), org: { slug: 'acme', tier: 3 }, tags: [] },
]
const ids = (o: ListOptions<Row, any>) => applyListOptions(rows, o).items.map(r => r.id)

test('normalizeOperator accepts tokens, aliases and spellings', () => {
  assert.equal(normalizeOperator('GT'), 'GT')
  assert.equal(normalizeOperator('>='), 'GTE')
  assert.equal(normalizeOperator('!='), 'NE')
  assert.equal(normalizeOperator('='), 'EQ')
  assert.equal(normalizeOperator('IS NOT'), 'IS_NOT')
  assert.equal(normalizeOperator('not in'), 'NOT_IN')
  assert.equal(normalizeOperator('starts-with'), 'STARTS_WITH')
  assert.equal(normalizeOperator('nope'), undefined)
})

test('toFilterNode: nothing in, null out; the simple map compiles to EQ / IN', () => {
  assert.equal(toFilterNode({}), null)
  assert.equal(toFilterNode({ filter: {}, where: {} }), null)
  assert.deepEqual(toFilterNode({ filter: { role: 'admin' } }), { kind: 'cmp', path: 'role', op: 'EQ', value: 'admin' })
  assert.deepEqual(toFilterNode({ filter: { role: ['a', 'b'], x: undefined } }), { kind: 'cmp', path: 'role', op: 'IN', value: ['a', 'b'] })
  assert.deepEqual(toFilterNode({ filter: { org: { slug: 'x' }, age: { GT: 1 } } }), {
    kind: 'and', nodes: [{ kind: 'cmp', path: 'org.slug', op: 'EQ', value: 'x' }, { kind: 'cmp', path: 'age', op: 'GT', value: 1 }],
  })
})

test('toFilterNode throws FilterError for unknown operators, bad values and absurd nesting', () => {
  assert.throws(() => toFilterNode({ where: { AND: [{ field: 'a', operator: 'BOGUS', value: 1 }] } }), FilterError)
  assert.equal(toFilterNode({ filter: { a: { b: {} } } }), null)   // empty nested objects filter nothing
  assert.throws(() => toFilterNode({ filter: { a: { toString: () => 1 } as never } }), FilterError)
  let deep: Record<string, unknown> = { x: 1 }
  for (let i = 0; i < 12; i++) deep = { n: deep }
  assert.throws(() => toFilterNode({ filter: deep }), FilterError)
})

test('simple map semantics are unchanged', () => {
  assert.deepEqual(ids({ filter: { role: 'admin' } }), [1, 3])
  assert.deepEqual(ids({ filter: { role: ['admin', 'user'] } }), [1, 2, 3, 5])
  assert.deepEqual(ids({ filter: { role: null } }), [4])
  assert.deepEqual(ids({ filter: { role: ['user', null] } }), [2, 4, 5])
  assert.deepEqual(ids({ filter: { role: [] } }), [])
})

test('comparison operators ignore nulls and compare numbers and dates', () => {
  assert.deepEqual(ids({ filter: { age: { GT: 36 } } }), [2, 4])
  assert.deepEqual(ids({ filter: { age: { GTE: 36, LT: 72 } } }), [1, 2, 5])
  assert.deepEqual(ids({ filter: { age: { LTE: 36 } } }), [1, 5])
  assert.deepEqual(ids({ filter: { created: { GT: new Date('2024-01-03') } } }), [4, 5])
  assert.deepEqual(ids({ filter: { created: { GTE: '2024-01-04' as never } } }), [4, 5])   // ISO string vs Date (after a query round trip)
})

test('EQ/NE/IN/NOT_IN/IS/IS_NOT', () => {
  assert.deepEqual(ids({ filter: { role: { NE: 'admin' } } }), [2, 4, 5])      // null rows count as "not admin"
  assert.deepEqual(ids({ filter: { role: { NOT_IN: ['admin', 'user'] } } }), [4])
  assert.deepEqual(ids({ filter: { age: { IS: null } } }), [3])
  assert.deepEqual(ids({ filter: { age: { IS_NOT: null } } }), [1, 2, 4, 5])
  assert.deepEqual(ids({ filter: { age: { EQ: 36 } } }), [1, 5])
  assert.deepEqual(ids({ filter: { role: { IN: ['admin'] } } }), [1, 3])
})

test('string operators are case-insensitive; LIKE supports % and _ and anchors', () => {
  assert.deepEqual(ids({ filter: { name: { CONTAINS: 'ADA' } } }), [1])
  assert.deepEqual(ids({ filter: { name: { STARTS_WITH: 'al' } } }), [2])
  assert.deepEqual(ids({ filter: { name: { ENDS_WITH: 'HOPPER' } } }), [3])
  assert.deepEqual(ids({ filter: { name: { LIKE: 'a%' } } }), [1, 2])
  assert.deepEqual(ids({ filter: { name: { LIKE: 'ada' } } }), [])
  assert.deepEqual(ids({ filter: { name: { LIKE: '%turing' } } }), [2])
  assert.deepEqual(ids({ filter: { name: { LIKE: 'gra_e%' } } }), [3])
  assert.deepEqual(ids({ filter: { name: { LIKE: '100%' } } }), [5])             // % is a wildcard, not literal
  assert.deepEqual(ids({ filter: { name: { LIKE: '(a)' } } }), [])               // regex characters are escaped
})

test('nested relations: object paths, missing relations, to-many any/none semantics', () => {
  assert.deepEqual(ids({ filter: { org: { slug: 'acme' } } }), [1, 2, 5])
  assert.deepEqual(ids({ filter: { org: { slug: 'acme', tier: { GTE: 3 } } } }), [5])
  assert.deepEqual(ids({ filter: { org: { slug: { NE: 'acme' } } } }), [3, 4])    // no org at all also satisfies NE
  assert.deepEqual(ids({ filter: { tags: { name: 'math' } } }), [1])             // any tag matches
  assert.deepEqual(ids({ filter: { tags: { name: 'code' } } }), [1, 2])
  assert.deepEqual(ids({ filter: { tags: { name: { NE: 'math' } } } }), [2, 3, 4, 5])   // none of the tags is 'math'
})

test('where groups: AND, OR, nesting, aliases', () => {
  assert.deepEqual(ids({ where: { OR: [{ field: 'role', operator: '=', value: 'admin' }, { field: 'age', operator: '>', value: 50 }] } }), [1, 3, 4])
  assert.deepEqual(ids({ where: { AND: [{ field: 'role', operator: 'IS NOT', value: null }, { field: 'age', operator: '<=', value: 36 }] } }), [1, 5])
  assert.deepEqual(ids({
    where: {
      OR: [
        { field: 'name', operator: 'starts with', value: 'ed' },
        { AND: [{ field: 'org.slug', operator: 'EQ', value: 'acme' }, { field: 'role', operator: 'EQ', value: 'user' }] },
      ],
    },
  }), [2, 4, 5])
  // AND and OR together: all AND rules plus at least one OR rule.
  assert.deepEqual(ids({
    where: { AND: [{ field: 'org.slug', operator: 'EQ', value: 'acme' }], OR: [{ field: 'age', operator: 'GT', value: 40 }, { field: 'role', operator: 'EQ', value: 'admin' }] },
  }), [1, 2])
  assert.deepEqual(ids({ where: {} }), [1, 2, 3, 4, 5])
})

test('filter, where and keyword combine with AND; totalCount reflects all of them', () => {
  const r = applyListOptions(rows, { filter: { org: { slug: 'acme' } }, where: { OR: [{ field: 'role', operator: 'EQ', value: 'user' }] }, keyword: 'a', perPage: 1 }, { searchFields: ['name'] })
  assert.equal(r.totalCount, 2)   // ids 2 (alan) and 5 (Real_Name has an "a")
  assert.deepEqual(r.items.map(i => i.id), [2])
})

test('unknown operator in where makes applyListOptions throw instead of widening', () => {
  assert.throws(() => ids({ where: { AND: [{ field: 'a', operator: 'BOGUS', value: 1 }] } }), FilterError)
})

test('matchFilterNode(null) matches everything', () => {
  assert.equal(matchFilterNode(rows[0], null), true)
})
