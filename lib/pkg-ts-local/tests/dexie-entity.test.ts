import { applyListOptions } from '@cw/pkg-ts-core'
import { EntityNotFoundError } from '@cw/pkg-ts-web'
import { describe, expect, it } from 'vitest'
import { createDexieEntityClient } from '../src/index.ts'
import { makeDb, type Note } from './helpers.ts'

const rows: Note[] = [
  { id: 'a', title: 'Buy milk', tag: 'home' },
  { id: 'b', title: 'Write report', tag: 'work' },
  { id: 'c', title: 'Call Ada', tag: null },
  { id: 'd', title: 'Milk the report', tag: 'work' },
]

describe('createDexieEntityClient', () => {
  it('create generates an id when missing and keeps a given one', async () => {
    const db = makeDb()
    const c = createDexieEntityClient<Note>(db.notes)
    const made = await c.create({ title: 'x', tag: null })
    expect(made.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(await db.notes.get(made.id)).toEqual(made)
    expect((await c.create({ id: 'fixed', title: 'y', tag: null })).id).toBe('fixed')
    await expect(c.create({ id: 'fixed', title: 'dup', tag: null })).rejects.toThrow()
  })

  it('get returns null for a missing id', async () => {
    const c = createDexieEntityClient<Note>(makeDb().notes)
    expect(await c.get('nope')).toBeNull()
  })

  it('update merges into the stored row, keeps the id, and rejects when missing', async () => {
    const db = makeDb(); await db.notes.bulkAdd(rows)
    const c = createDexieEntityClient<Note>(db.notes)
    expect(await c.update({ id: 'a', title: 'Buy oat milk' })).toEqual({ id: 'a', title: 'Buy oat milk', tag: 'home' })
    expect((await db.notes.get('a'))?.title).toBe('Buy oat milk')
    await expect(c.update({ id: 'zzz', title: 'x' })).rejects.toBeInstanceOf(EntityNotFoundError)
    await expect(c.update({ id: 'zzz', title: 'x' })).rejects.toThrow('notes zzz not found')
  })

  it('remove deletes and is idempotent', async () => {
    const db = makeDb(); await db.notes.bulkAdd(rows)
    const c = createDexieEntityClient<Note>(db.notes)
    await c.remove('a'); await c.remove('a')
    expect(await db.notes.count()).toBe(3)
  })

  it('list returns exactly what applyListOptions returns (filter, keyword, sort, paging, select)', async () => {
    const db = makeDb(); await db.notes.bulkAdd(rows)
    const c = createDexieEntityClient<Note>(db.notes, { searchFields: ['title'] })
    const opts = [
      {},
      { filter: { tag: 'work' } },
      { filter: { tag: null } },
      { keyword: 'milk', orderBy: { title: 'desc' as const } },
      { perPage: 2, page: 2, orderBy: { id: 'asc' as const } },
      { select: ['id' as const], orderBy: { tag: 'asc' as const, id: 'desc' as const } },
    ]
    for (const o of opts) {
      expect(await c.list(o)).toEqual(applyListOptions(rows, o, { searchFields: ['title'] }))
    }
  })

  it('beforeWrite can stamp rows on create and update', async () => {
    const db = makeDb()
    const c = createDexieEntityClient<Note>(db.notes, { beforeWrite: (row, op) => ({ ...row, tag: op }) })
    const made = await c.create({ id: 'x', title: 't', tag: null })
    expect(made.tag).toBe('create')
    expect((await c.update({ id: 'x', title: 'u' })).tag).toBe('update')
  })

  it('newId can be supplied', async () => {
    let i = 0
    const c = createDexieEntityClient<Note>(makeDb().notes, { newId: () => `id-${++i}` })
    expect((await c.create({ title: 'a', tag: null })).id).toBe('id-1')
  })
})
