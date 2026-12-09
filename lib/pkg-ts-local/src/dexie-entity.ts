import { applyListOptions, type ListOptions, type ListResponse } from '@cwdev/pkg-ts-core'
import { EntityNotFoundError, type EntityClient } from '@cwdev/pkg-ts-web'
import type { Table } from 'dexie'
import { toRaw } from 'vue'

/**
 * A plain copy of `value` with every Vue reactive proxy unwrapped. IndexedDB stores via structured clone,
 * which throws a DataCloneError on a Proxy; form state (`{ ...reactiveState }`) carries nested ones.
 */
export function toPlain<V>(value: V): V {
  const raw = toRaw(value)
  if (Array.isArray(raw)) return raw.map(toPlain) as V
  if (raw && typeof raw === 'object' && Object.getPrototypeOf(raw) === Object.prototype) {
    return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, toPlain(v)])) as V
  }
  return raw
}

export interface DexieEntityOptions<T> {
  /** Name used in errors. Default: the table name. */
  name?: string
  /** Fields the list `keyword` searches. Default: every string field of a row. */
  searchFields?: readonly (string & keyof T)[]
  /** Make an id for rows created without one. Default: `crypto.randomUUID()`. */
  newId?: () => string
  /** Last chance to adjust a row before it is written (timestamps, defaults). */
  beforeWrite?: (row: T, op: 'create' | 'update') => T
}

/**
 * `EntityClient` over a Dexie table keyed by a string `id`.
 *
 * `list` reads the table and applies `applyListOptions`, so results are by construction what any
 * other adapter must return. That is O(rows) per list: fine for the thousands of rows a browser app
 * holds, and the place to add indexed `where()` fast paths if a table outgrows it.
 */
export function createDexieEntityClient<
  T extends { id: string },
  TCreate = Partial<Omit<T, 'id'>> & { id?: string },
  TUpdate extends { id: string } = Partial<T> & { id: string },
>(table: Table<T, string>, options: DexieEntityOptions<T> = {}): EntityClient<T, TCreate, TUpdate> {
  const name = options.name ?? table.name
  const newId = options.newId ?? (() => globalThis.crypto.randomUUID())
  const write = (row: T, op: 'create' | 'update') => options.beforeWrite?.(row, op) ?? row

  return {
    async list(listOptions?: ListOptions<T, any>): Promise<ListResponse<T>> {
      return applyListOptions(await table.toArray(), listOptions, { searchFields: options.searchFields })
    },
    async get(id) {
      return (await table.get(id)) ?? null
    },
    async create(data) {
      const input = toPlain(data) as Partial<T>
      const row = write({ ...input, id: input.id ?? newId() } as T, 'create')
      await table.add(row)
      return row
    },
    update(data) {
      return table.db.transaction('rw', table, async () => {
        const current = await table.get(data.id)
        if (!current) throw new EntityNotFoundError(name, data.id)
        const next = write({ ...current, ...(toPlain(data) as object), id: current.id } as T, 'update')
        await table.put(next)
        return next
      })
    },
    async remove(id) {
      await table.delete(id)
    },
  }
}
