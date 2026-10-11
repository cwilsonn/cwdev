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
  const p = listOptionsFromQuery('page=abc&perPage=1.5&orderBy[a]=sideways&orderBy[b]=desc&filter[deep][x][y][z][a][b][c][d][e]=1&select[]=&keyword=&unknown=1')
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

test('rich filters: operator maps and relations round trip as strings', () => {
  const q = listOptionsToQuery({ filter: { age: { GT: 30, LT: 50 }, org: { slug: 'acme', created: { GTE: new Date('2024-01-01T00:00:00.000Z') } }, role: ['a', 'b'] } })
  assert.equal(dec(q), 'filter[age][GT]=30&filter[age][LT]=50&filter[org][slug]=acme&filter[org][created][GTE]=2024-01-01T00:00:00.000Z&filter[role][]=a&filter[role][]=b')
  assert.deepEqual(listOptionsFromQuery(q).filter, {
    age: { GT: '30', LT: '50' }, org: { slug: 'acme', created: { GTE: '2024-01-01T00:00:00.000Z' } }, role: ['a', 'b'],
  })
})

test('rich filters: a null operand survives (IS / EQ null)', () => {
  const q = listOptionsToQuery({ filter: { deletedAt: { IS: null } } })
  assert.equal(dec(q), 'filter[deletedAt][IS]')
  assert.deepEqual(listOptionsFromQuery(q).filter, { deletedAt: { IS: null } })
})

test('rule groups round trip with indexed arrays, nesting and aliases kept as written', () => {
  const where = {
    OR: [
      { field: 'name', operator: 'LIKE', value: 'ad%' },
      { AND: [{ field: 'age', operator: '>=', value: 30 }, { field: 'org.slug', operator: 'IN', value: ['a', 'b'] }] },
    ],
  }
  const q = listOptionsToQuery({ page: 1, where })
  assert.ok(q.startsWith('page=1&where'), q)
  assert.deepEqual(listOptionsFromQuery(q).where, {
    OR: [
      { field: 'name', operator: 'LIKE', value: 'ad%' },
      { AND: [{ field: 'age', operator: '>=', value: '30' }, { field: 'org.slug', operator: 'IN', value: ['a', 'b'] }] },
    ],
  })
})

test('rule values are coerced with the field and the normalised operator', () => {
  const calls: unknown[][] = []
  const p = listOptionsFromQuery('where[AND][0][field]=age&where[AND][0][operator]=%3E%3D&where[AND][0][value]=30&filter[age][LT]=50', {
    coerceFilter: (f, v, op) => { calls.push([f, v, op]); return f === 'age' ? Number(v) : v },
  })
  assert.deepEqual(p.where, { AND: [{ field: 'age', operator: '>=', value: 30 }] })
  assert.deepEqual(p.filter, { age: { LT: 50 } })
  assert.deepEqual(calls, [['age', '50', 'LT'], ['age', '30', 'GTE']])
})

test('an unknown rule operator is preserved, not dropped (dropping would widen the result)', () => {
  const p = listOptionsFromQuery('where[AND][0][field]=a&where[AND][0][operator]=BOGUS&where[AND][0][value]=1')
  assert.deepEqual(p.where, { AND: [{ field: 'a', operator: 'BOGUS', value: '1' }] })
})

test('rule groups are size- and depth-capped', () => {
  const many = Array.from({ length: 300 }, (_, i) => `where[AND][${i}][field]=f&where[AND][${i}][operator]=EQ&where[AND][${i}][value]=1`).join('&')
  assert.ok((listOptionsFromQuery(many).where?.AND?.length ?? 0) <= 100)
  const deep = 'where' + '[AND][0]'.repeat(12) + '[field]=f'
  assert.deepEqual(listOptionsFromQuery(deep).where ?? {}, {})
})
