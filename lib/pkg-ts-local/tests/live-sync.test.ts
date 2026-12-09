import { useEntity } from '@cwdev/pkg-ts-web'
import { describe, expect, it, vi } from 'vitest'
import { createDexieEntityClient, syncQueriesWithTable, useLiveSync } from '../src/index.ts'
import { makeDb, withApp, type Note } from './helpers.ts'

describe('liveQuery -> vue-query bridge', () => {
  it('refreshes lists when the table is written by someone other than the composable', async () => {
    const db = makeDb()
    const client = createDexieEntityClient<Note>(db.notes)
    const { result, stop } = withApp(() => {
      useLiveSync(db.notes, 'notes')
      return useEntity(client, 'notes').getList({ perPage: 10, orderBy: { id: 'asc' } })
    })
    await vi.waitFor(() => expect(result.isSuccess.value).toBe(true))
    expect(result.data.value?.totalCount).toBe(0)

    await db.notes.add({ id: 'a', title: 'written directly', tag: null })   // not through useEntity
    await vi.waitFor(() => expect(result.data.value?.items.map(i => i.id)).toEqual(['a']))
    await db.notes.update('a', { title: 'edited directly' })
    await db.notes.bulkAdd([{ id: 'b', title: 'b', tag: null }, { id: 'c', title: 'c', tag: null }])
    await vi.waitFor(() => expect(result.data.value?.totalCount).toBe(3))
    await db.notes.delete('a')
    await vi.waitFor(() => expect(result.data.value?.totalCount).toBe(2))
    stop()
  })

  it('does not invalidate for the initial state, and stops after unsubscribe / scope disposal', async () => {
    const db = makeDb()
    const { queryClient, stop } = withApp(() => 0)
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const unsubscribe = syncQueriesWithTable(queryClient, db.notes, 'notes')
    await new Promise(r => setTimeout(r, 50))
    expect(spy).not.toHaveBeenCalled()

    await db.notes.add({ id: 'a', title: 't', tag: null })
    await vi.waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['notes'] }))
    unsubscribe()
    spy.mockClear()
    await db.notes.add({ id: 'b', title: 't', tag: null })
    await new Promise(r => setTimeout(r, 100))
    expect(spy).not.toHaveBeenCalled()
    stop()
  })

  it('useLiveSync unsubscribes when its scope stops', async () => {
    const db = makeDb()
    const { queryClient, stop } = withApp(() => useLiveSync(db.notes, 'notes'))
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    stop()
    await db.notes.add({ id: 'a', title: 't', tag: null })
    await new Promise(r => setTimeout(r, 100))
    expect(spy).not.toHaveBeenCalled()
  })

  it('mutations through useEntity still refresh the list', async () => {
    const db = makeDb()
    const client = createDexieEntityClient<Note>(db.notes)
    const { result, stop } = withApp(() => {
      const e = useEntity(client, 'notes')
      return { e, list: e.getList({ orderBy: { title: 'asc' } }) }
    })
    await vi.waitFor(() => expect(result.list.isSuccess.value).toBe(true))
    await result.e.createAsync({ title: 'one', tag: null })
    await vi.waitFor(() => expect(result.list.data.value?.totalCount).toBe(1))
    stop()
  })
})
