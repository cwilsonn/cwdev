import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_PER_PAGE, MAX_PER_PAGE, applyListOptions, emptyListResponse, pageCount, pageOffset, withListDefaults,
} from '../src/index.ts'

interface Row { id: number; name: string; role: string | null; age: number | null; created: Date }
const rows: Row[] = [
  { id: 1, name: 'Ada Lovelace', role: 'admin', age: 36, created: new Date('2024-01-03') },
  { id: 2, name: 'alan turing', role: 'user', age: 41, created: new Date('2024-01-01') },
  { id: 3, name: 'Grace Hopper', role: 'admin', age: null, created: new Date('2024-01-02') },
  { id: 4, name: 'Edsger Dijkstra', role: null, age: 72, created: new Date('2024-01-04') },
  { id: 5, name: 'Barbara Liskov', role: 'user', age: 36, created: new Date('2024-01-05') },
]
const ids = (r: { items: Row[] }) => r.items.map(i => i.id)

test('withListDefaults fills and clamps page/perPage', () => {
  assert.deepEqual(withListDefaults(), { page: 1, perPage: DEFAULT_PER_PAGE })
  assert.equal(withListDefaults({ page: 0 }).page, 1)
  assert.equal(withListDefaults({ page: 2.9 }).page, 2)
  assert.equal(withListDefaults({ perPage: 0 }).perPage, 1)
  assert.equal(withListDefaults({ perPage: 10_000 }).perPage, MAX_PER_PAGE)
  assert.equal(withListDefaults({ perPage: Number.NaN }).perPage, DEFAULT_PER_PAGE)
  assert.equal(withListDefaults({ keyword: 'x', page: 3 }).keyword, 'x')
})

test('pageOffset and pageCount', () => {
  assert.equal(pageOffset(1, 20), 0)
  assert.equal(pageOffset(3, 20), 40)
  assert.equal(pageOffset(0, 20), 0)
  assert.equal(pageCount(0, 20), 0)
  assert.equal(pageCount(41, 20), 3)
  assert.equal(pageCount(40, 20), 2)
})

test('emptyListResponse keeps the requested page size', () => {
  assert.deepEqual(emptyListResponse({ page: 2, perPage: 5 }), { items: [], totalCount: 0, page: 2, perPage: 5 })
})

test('no options: everything, default paging, input untouched', () => {
  const copy = [...rows]
  const r = applyListOptions(rows)
  assert.deepEqual(ids(r), [1, 2, 3, 4, 5])
  assert.equal(r.totalCount, 5)
  assert.equal(r.page, 1)
  assert.equal(r.perPage, DEFAULT_PER_PAGE)
  assert.deepEqual(rows, copy)
})

test('filter: scalar equality, arrays are IN, null matches missing, undefined ignored', () => {
  assert.deepEqual(ids(applyListOptions(rows, { filter: { role: 'admin' } })), [1, 3])
  assert.deepEqual(ids(applyListOptions(rows, { filter: { role: ['admin', 'user'] } })), [1, 2, 3, 5])
  assert.deepEqual(ids(applyListOptions(rows, { filter: { role: null } })), [4])
  assert.deepEqual(ids(applyListOptions(rows, { filter: { role: ['user', null] } })), [2, 4, 5])
  assert.deepEqual(ids(applyListOptions(rows, { filter: { role: undefined } })), [1, 2, 3, 4, 5])
  assert.deepEqual(ids(applyListOptions(rows, { filter: { role: 'admin', age: 36 } })), [1])
})

test('keyword: case-insensitive substring over string fields, or the given searchFields', () => {
  assert.deepEqual(ids(applyListOptions(rows, { keyword: 'ADA' })), [1])
  assert.deepEqual(ids(applyListOptions(rows, { keyword: 'a' })), [1, 2, 3, 4, 5])
  assert.deepEqual(ids(applyListOptions(rows, { keyword: 'admin' })), [1, 3])
  assert.deepEqual(ids(applyListOptions(rows, { keyword: 'admin' }, { searchFields: ['name'] })), [])
  assert.deepEqual(ids(applyListOptions(rows, { keyword: '   ' })), [1, 2, 3, 4, 5])
  assert.deepEqual(ids(applyListOptions(rows, { keyword: null })), [1, 2, 3, 4, 5])
})

test('orderBy: asc/desc, numbers, dates, case-insensitive strings, nulls last in both directions', () => {
  assert.deepEqual(ids(applyListOptions(rows, { orderBy: { name: 'asc' } })), [1, 2, 5, 4, 3])
  assert.deepEqual(ids(applyListOptions(rows, { orderBy: { age: 'asc' } })), [1, 5, 2, 4, 3])
  assert.deepEqual(ids(applyListOptions(rows, { orderBy: { age: 'desc' } })), [4, 2, 1, 5, 3])
  assert.deepEqual(ids(applyListOptions(rows, { orderBy: { created: 'desc' } })), [5, 4, 1, 3, 2])
})

test('orderBy: key order is priority and the sort is stable for ties', () => {
  assert.deepEqual(ids(applyListOptions(rows, { orderBy: { age: 'asc', name: 'desc' } })), [5, 1, 2, 4, 3])
  assert.deepEqual(ids(applyListOptions(rows, { orderBy: { role: 'asc' } })), [1, 3, 2, 5, 4])
})

test('paging: totalCount is before paging; out-of-range page is empty', () => {
  const p2 = applyListOptions(rows, { perPage: 2, page: 2, orderBy: { id: 'asc' } })
  assert.deepEqual(ids(p2), [3, 4])
  assert.equal(p2.totalCount, 5)
  assert.deepEqual(ids(applyListOptions(rows, { perPage: 2, page: 3, orderBy: { id: 'asc' } })), [5])
  const beyond = applyListOptions(rows, { perPage: 2, page: 9 })
  assert.deepEqual(beyond.items, [])
  assert.equal(beyond.totalCount, 5)
  const filtered = applyListOptions(rows, { filter: { role: 'admin' }, perPage: 1, page: 2 })
  assert.deepEqual(ids(filtered), [3])
  assert.equal(filtered.totalCount, 2)
})

test('select projects the returned fields only', () => {
  const r = applyListOptions(rows, { select: ['id', 'name'], perPage: 1 })
  assert.deepEqual(r.items, [{ id: 1, name: 'Ada Lovelace' }])
})

test('orderBy accepts dotted paths into nested objects (nulls last)', () => {
  const nested = [
    { id: 1, who: { team: 'infra' } }, { id: 2, who: null }, { id: 3, who: { team: 'design' } }, { id: 4, who: { team: 'Platform' } },
  ]
  const asc = applyListOptions(nested, { orderBy: { 'who.team': 'asc' } } as never)
  assert.deepEqual(asc.items.map(r => r.id), [3, 1, 4, 2])
  const desc = applyListOptions(nested, { orderBy: { 'who.team': 'desc' } } as never)
  assert.deepEqual(desc.items.map(r => r.id), [4, 1, 3, 2])
})
