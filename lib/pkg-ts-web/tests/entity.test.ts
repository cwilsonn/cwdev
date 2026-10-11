import { describe, expect, it } from 'vitest'
import { FetchHttpClient, RestApiService, createApi, createHttpEntityClient, useApi } from '../src/index.ts'
import { fakeFetch, json, withApp } from './helpers.ts'

interface User { id: string, name: string }
const apiWith = (...r: Parameters<typeof fakeFetch>) => {
  const f = fakeFetch(...r)
  return { ...f, api: RestApiService(new FetchHttpClient({ baseUrl: '/api', fetch: f.fetch })) }
}

describe('createHttpEntityClient', () => {
  it('lists with the shared query format and returns the response as is', async () => {
    const page = { items: [{ id: '1', name: 'Ada' }], totalCount: 1, page: 2, perPage: 5 }
    const { api, calls } = apiWith(json(page))
    const c = createHttpEntityClient<User>(api, '/users/')
    expect(await c.list({ page: 2, perPage: 5, keyword: 'ad', orderBy: { name: 'asc' }, filter: { id: '1' } })).toEqual(page)
    expect(decodeURIComponent(calls[0]!.url)).toBe('/api/users?page=2&perPage=5&keyword=ad&orderBy[name]=asc&filter[id]=1')
  })

  it('lists without a query when no options are given, and wraps a bare array as one page', async () => {
    const { api, calls } = apiWith(json([{ id: '1', name: 'A' }, { id: '2', name: 'B' }]))
    const r = await createHttpEntityClient<User>(api, 'users').list()
    expect(calls[0]!.url).toBe('/api/users')
    expect(r).toEqual({ items: [{ id: '1', name: 'A' }, { id: '2', name: 'B' }], totalCount: 2, page: 1, perPage: 20 })
  })

  it('get returns null on 404 but rethrows other errors; ids are url-encoded', async () => {
    const { api, calls } = apiWith(json({}, 404), json({}, 500))
    const c = createHttpEntityClient<User>(api, 'users')
    expect(await c.get('a/b')).toBeNull()
    expect(calls[0]!.url).toBe('/api/users/a%2Fb')
    await expect(c.get('x')).rejects.toMatchObject({ status: 500 })
  })

  it('create/update/remove use POST, PATCH /:id and DELETE /:id', async () => {
    const { api, calls } = apiWith(json({ id: '9', name: 'N' }))
    const c = createHttpEntityClient<User>(api, 'users')
    await c.create({ name: 'N' })
    await c.update({ id: '9', name: 'M' })
    await c.remove('9')
    expect(calls.map(r => `${r.method} ${r.url} ${r.body ?? ''}`)).toEqual([
      'POST /api/users {"name":"N"}', 'PATCH /api/users/9 {"id":"9","name":"M"}', 'DELETE /api/users/9 ',
    ])
  })

  it('reads a reactive path at call time', async () => {
    const { api, calls } = apiWith(json({ items: [], totalCount: 0, page: 1, perPage: 20 }))
    let p = 'a'
    const c = createHttpEntityClient<User>(api, () => p)
    await c.list(); p = 'b'; await c.list()
    expect(calls.map(r => r.url)).toEqual(['/api/a', '/api/b'])
  })
})

describe('createApi / useApi', () => {
  it('provides the service to composables', () => {
    const { api } = apiWith(json({}))
    const { result } = withApp(() => useApi(), [app => app.use(createApi(api))])
    expect(result).toBe(api)
  })

  it('throws a clear error when no service was registered', () => {
    expect(() => withApp(() => useApi())).toThrow(/cw:api/)
  })
})
