import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listOptionsFromQuery, listOptionsToQuery } from '../src/index.ts'

const dec = (s: string) => decodeURIComponent(s)

test('toQuery writes bracket notation, omits empties and keeps orderBy order', () => {
  const q = listOptionsToQuery({
    page: 2, perPage: 25, keyword: 'ada', orderBy: { name: 'asc', age: 'desc' },
    filter: { role: 'admin', status: ['a', 'b'], deletedAt: null, skipped: undefined },
    select: ['id', 'name'],
  })
  assert.equal(dec(q), 'page=2&perPage=25&keyword=ada&orderBy[name]=asc&orderBy[age]=desc&filter[role]=admin&filter[status][]=a&filter[status][]=b&filter[deletedAt]&select[]=id&select[]=name')
  assert.equal(listOptionsToQuery({}), '')
  assert.equal(listOptionsToQuery({ keyword: '', filter: {}, orderBy: {}, select: [] }), '')
})

test('round trip: numbers come back as numbers, filter values as strings, null and arrays preserved', () => {
  const parsed = listOptionsFromQuery(listOptionsToQuery({
    page: 3, perPage: 10, keyword: 'a&b = c', orderBy: { name: 'desc', id: 'asc' },
    filter: { role: 'admin', age: 36, tags: ['x y', 'z'], deletedAt: null }, select: ['id'],
  }))
  assert.deepEqual(parsed, {
    page: 3, perPage: 10, keyword: 'a&b = c', orderBy: { name: 'desc', id: 'asc' },
    filter: { role: 'admin', age: '36', tags: ['x y', 'z'], deletedAt: null }, select: ['id'],
  })
  assert.deepEqual(Object.keys(parsed.orderBy!), ['name', 'id'])
})

test('fromQuery accepts a leading ?, URLSearchParams and a parsed object', () => {
  assert.deepEqual(listOptionsFromQuery('?page=2&filter[a]=1'), { page: 2, filter: { a: '1' } })
  assert.deepEqual(listOptionsFromQuery(new URLSearchParams('page=4&keyword=hello+world')), { page: 4, keyword: 'hello world' })
  assert.deepEqual(listOptionsFromQuery({ page: '5', orderBy: { x: 'ASC' }, select: 'id' }), { page: 5, orderBy: { x: 'asc' }, select: ['id'] })
})

test('fromQuery drops malformed input instead of throwing', () => {
  const p = listOptionsFromQuery('page=abc&perPage=1.5&orderBy[a]=sideways&orderBy[b]=desc&filter[deep][x]=1&select[]=&keyword=&unknown=1')
  assert.deepEqual(p, { orderBy: { b: 'desc' } })
  assert.deepEqual(listOptionsFromQuery('page[]=1&keyword[]=a&orderBy=x&filter=y&select[a]=b'), {})
})

test('fromQuery is safe against prototype pollution and huge arrays', () => {
  const p = listOptionsFromQuery('filter[__proto__][x]=1&filter[constructor][prototype][y]=1&__proto__[z]=1')
  assert.deepEqual(p, {})
  assert.equal(({} as Record<string, unknown>).x, undefined)
  const many = Array.from({ length: 500 }, (_, i) => `select[]=f${i}`).join('&')
  assert.ok((listOptionsFromQuery(many).select?.length ?? 0) <= 100)
})

test('coerceFilter types filter values', () => {
  const p = listOptionsFromQuery('filter[age]=36&filter[active]=true&filter[role]=admin', {
    coerceFilter: (k, v) => (k === 'age' ? Number(v) : k === 'active' ? v === 'true' : v),
  })
  assert.deepEqual(p.filter, { age: 36, active: true, role: 'admin' })
})
