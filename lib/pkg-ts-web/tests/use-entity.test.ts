import { ref } from 'vue'
import { applyListOptions, type ListOptions, type ListResponse } from '@cw/pkg-ts-core'
import { describe, expect, it, vi } from 'vitest'
import { createApi, FetchHttpClient, RestApiService, useEntity, useRestResource, type EntityClient } from '../src/index.ts'
import { fakeFetch, json, withApp } from './helpers.ts'

interface Item { id: string, name: string, role: string }

/** In-memory adapter built on the contract's reference implementation: also proves the two agree. */
function memoryClient(seed: Item[]) {
  let rows = [...seed]
  let nextId = seed.length + 1
  const calls = { list: 0, get: 0 }
  const client: EntityClient<Item> = {
    async list(options?: ListOptions<Item, any>): Promise<ListResponse<Item>> { calls.list++; return applyListOptions(rows, options) },
    async get(id) { calls.get++; return rows.find(r => r.id === id) ?? null },
    async create(data) { const row = { id: String(nextId++), name: '', role: 'user', ...data }; rows.push(row); return row },
    async update(data) { rows = rows.map(r => (r.id === data.id ? { ...r, ...data } : r)); return rows.find(r => r.id === data.id)! },
    async remove(id) { rows = rows.filter(r => r.id !== id) },
  }
  return { client, calls }
}
const seed: Item[] = [
  { id: '1', name: 'Ada', role: 'admin' }, { id: '2', name: 'Alan', role: 'user' },
  { id: '3', name: 'Grace', role: 'admin' }, { id: '4', name: 'Edsger', role: 'user' },
]

describe('useEntity', () => {
  it('getList loads a page and refetches when options change, keeping the previous page meanwhile', async () => {
    const { client, calls } = memoryClient(seed)
    const { result: list, stop } = withApp(() => useEntity(client, 'items').getList({ perPage: 2 }))
    await vi.waitFor(() => expect(list.isSuccess.value).toBe(true))
    expect(list.data.value?.items.map(i => i.id)).toEqual(['1', '2'])
    expect(list.data.value?.totalCount).toBe(4)

    list.options.value = { ...list.options.value, page: 2 }
    await vi.waitFor(() => expect(list.data.value?.items.map(i => i.id)).toEqual(['3', '4']))
    list.options.value = { ...list.options.value, page: 1, filter: { role: 'admin' } }
    await vi.waitFor(() => expect(list.data.value?.totalCount).toBe(2))
    expect(calls.list).toBe(3)
    stop()
  })

  it('refetches when a rich filter changes (operators, nested relations, rule groups)', async () => {
    interface Person { id: string, name: string, age: number, org: { slug: string } }
    const people: Person[] = [
      { id: '1', name: 'Ada', age: 36, org: { slug: 'acme' } }, { id: '2', name: 'Alan', age: 41, org: { slug: 'acme' } },
      { id: '3', name: 'Grace', age: 85, org: { slug: 'navy' } },
    ]
    const client: EntityClient<Person> = {
      list: async o => applyListOptions(people, o), get: async () => null, create: async d => d as Person, update: async d => d as Person, remove: async () => {},
    }
    const { result: list, stop } = withApp(() => useEntity(client, 'people').getList({ perPage: 10, orderBy: { id: 'asc' } }))
    await vi.waitFor(() => expect(list.data.value?.totalCount).toBe(3))
    list.options.value = { ...list.options.value, filter: { org: { slug: 'acme' }, age: { GT: 36 } } }
    await vi.waitFor(() => expect(list.data.value?.items.map(i => i.id)).toEqual(['2']))
    list.options.value = { perPage: 10, where: { OR: [{ field: 'age', operator: '>', value: 80 }, { field: 'name', operator: 'LIKE', value: 'ad%' }] } }
    await vi.waitFor(() => expect(list.data.value?.items.map(i => i.id)).toEqual(['1', '3']))
    stop()
  })

  it('getOne is idle without an id, loads when it appears, and gives null for a missing entity', async () => {
    const { client, calls } = memoryClient(seed)
    const { result, stop } = withApp(() => {
      const id = ref<string | null>(null)
      return { id, one: useEntity(client, 'items').getOne(id) }
    })
    await Promise.resolve()
    expect(calls.get).toBe(0)
    result.id.value = '2'
    await vi.waitFor(() => expect(result.one.data.value?.name).toBe('Alan'))
    result.id.value = '99'
    await vi.waitFor(() => expect(result.one.isSuccess.value && result.one.data.value === null).toBe(true))
    stop()
  })

  it('mutations invalidate the entity queries so lists refresh', async () => {
    const { client } = memoryClient(seed)
    const onSuccess = vi.fn()
    const { result, stop } = withApp(() => {
      const e = useEntity(client, 'items', { onSuccess })
      return { e, list: e.getList({ perPage: 10, orderBy: { id: 'asc' } }) }
    })
    await vi.waitFor(() => expect(result.list.data.value?.totalCount).toBe(4))

    const created = await result.e.createAsync({ name: 'Barbara', role: 'user' })
    expect(created.id).toBe('5')
    await vi.waitFor(() => expect(result.list.data.value?.totalCount).toBe(5))
    await result.e.updateAsync({ id: '1', name: 'Ada L.' })
    await vi.waitFor(() => expect(result.list.data.value?.items[0]?.name).toBe('Ada L.'))
    await result.e.deleteAsync('2')
    await vi.waitFor(() => expect(result.list.data.value?.totalCount).toBe(4))
    expect(onSuccess).toHaveBeenCalledTimes(3)
    stop()
  })

  it('saveAsync updates when the payload has an id and creates otherwise', async () => {
    const { client } = memoryClient(seed)
    const { result, stop } = withApp(() => useEntity(client, 'items'))
    const made = await result.saveAsync({ name: 'New' })
    expect(made.id).toBe('5')
    const changed = await result.saveAsync({ id: '5', name: 'Newer' })
    expect(changed).toMatchObject({ id: '5', name: 'Newer' })
    stop()
  })

  it('surfaces mutation errors and calls onError', async () => {
    const { client } = memoryClient(seed)
    client.create = async () => { throw new Error('nope') }
    const onError = vi.fn()
    const { result, stop } = withApp(() => useEntity(client, 'items', { onError }))
    await expect(result.createAsync({ name: 'x' })).rejects.toThrow('nope')
    await vi.waitFor(() => expect(result.createError.value?.message).toBe('nope'))
    expect(result.mutateError.value?.message).toBe('nope')
    expect(onError).toHaveBeenCalled()
    stop()
  })

  it('getAll returns plain items up to the page cap', async () => {
    const { client } = memoryClient(seed)
    const { result: all, stop } = withApp(() => useEntity(client, 'items').getAll({ filter: { role: 'user' } }))
    await vi.waitFor(() => expect(all.isSuccess.value).toBe(true))
    expect(all.data.value?.map(i => i.id)).toEqual(['2', '4'])
    stop()
  })
})

describe('server rendering option', () => {
  it('does not fetch on the server by default (the server renders the loading state the browser starts with)', async () => {
    const { client, calls } = memoryClient(seed)
    const { result, stop } = withApp(() => useEntity(client, 'items', { server: true }).getList({ perPage: 2 }))
    await new Promise(r => setTimeout(r, 100))
    expect(calls.list).toBe(0)
    expect(result.data.value).toBeUndefined()
    stop()
  })

  it('with ssr:true it fetches on the server and registers a server prefetch', async () => {
    const { client, calls } = memoryClient(seed)
    const { result, stop } = withApp(() => useEntity(client, 'items', { server: true, ssr: true }).getList({ perPage: 2 }))
    await vi.waitFor(() => expect(result.data.value?.totalCount).toBe(4))
    expect(calls.list).toBe(1)
    stop()
  })

  it('on the client (default) it fetches as usual', async () => {
    const { client, calls } = memoryClient(seed)
    const { result, stop } = withApp(() => useEntity(client, 'items').getOne('2'))
    await vi.waitFor(() => expect(result.data.value?.name).toBe('Alan'))
    expect(calls.get).toBe(1)
    stop()
  })
})

describe('useRestResource', () => {
  it('lists through the registered api service and refetches after a mutation', async () => {
    let rows = [{ id: '1', name: 'A', role: 'user' }]
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (method === 'POST') { rows = [...rows, { id: '2', ...JSON.parse(String(init!.body)) }]; return json(rows[1]) }
      return json({ items: rows, totalCount: rows.length, page: 1, perPage: 15 })
    }) as typeof fetch
    const api = RestApiService(new FetchHttpClient({ baseUrl: '/api', fetch: fetchImpl }))
    const { result, stop } = withApp(() => {
      const r = useRestResource<Item>('items')
      return { r, list: r.getList() }
    }, [app => app.use(createApi(api))])
    await vi.waitFor(() => expect(result.list.data.value?.totalCount).toBe(1))
    await result.r.createAsync({ name: 'B', role: 'user' })
    await vi.waitFor(() => expect(result.list.data.value?.totalCount).toBe(2))
    stop()
  })
})
