import { listOptionsToQuery, type ListOptions, type ListResponse, withListDefaults } from '@cwdev/pkg-ts-core'
import type { MaybeRefOrGetter } from 'vue'
import { isHttpError, type IRestApiService } from '../http/index.ts'
import { resolvePath } from '../vue.ts'

/** `update` on a missing entity rejects with this (the HTTP adapter surfaces the server's 404 `HttpError`). */
export class EntityNotFoundError extends Error {
  constructor(readonly entity: string, readonly id: string) {
    super(`${entity} ${id} not found`)
    this.name = 'EntityNotFoundError'
  }
}

/**
 * Where an entity lives. Pages and composables only see this interface, so the same screens run
 * against a REST API (`createHttpEntityClient`), a browser database (Dexie adapter in
 * pkg-nuxt-layer-local), or a test double. Semantics of `list` are those of
 * `applyListOptions` in @cwdev/pkg-ts-core.
 */
export interface EntityClient<
  T extends { id: string },
  TCreate = Partial<Omit<T, 'id'>>,
  TUpdate extends { id: string } = Partial<T> & { id: string },
> {
  list(options?: ListOptions<T, any>, init?: { signal?: AbortSignal }): Promise<ListResponse<T>>
  /** `null` when the entity does not exist. */
  get(id: string, init?: { signal?: AbortSignal }): Promise<T | null>
  create(data: TCreate): Promise<T>
  update(data: TUpdate): Promise<T>
  remove(id: string): Promise<void>
}

/** REST conventions: GET /p?query, GET /p/:id, POST /p, PATCH /p/:id, DELETE /p/:id. */
export function createHttpEntityClient<
  T extends { id: string },
  TCreate = Partial<Omit<T, 'id'>>,
  TUpdate extends { id: string } = Partial<T> & { id: string },
>(api: IRestApiService, path: MaybeRefOrGetter<string>): EntityClient<T, TCreate, TUpdate> {
  const base = () => resolvePath(path)
  return {
    async list(options, init) {
      const query = listOptionsToQuery(options)
      const result = await api.get<ListResponse<T> | T[]>(`/${base()}${query ? `?${query}` : ''}`, init)
      if (Array.isArray(result)) {
        // Endpoints that return a bare array: treat it as a single page.
        const { page, perPage } = withListDefaults(options)
        return { items: result, totalCount: result.length, page, perPage }
      }
      return result
    },
    async get(id, init) {
      try {
        return await api.get<T>(`/${base()}/${encodeURIComponent(id)}`, init)
      } catch (err) {
        if (isHttpError(err) && err.status === 404) return null
        throw err
      }
    },
    create: data => api.post<T, TCreate>(`/${base()}`, data),
    update: data => api.patch<T, TUpdate>(`/${base()}/${encodeURIComponent(data.id)}`, data),
    async remove(id) {
      await api.delete(`/${base()}/${encodeURIComponent(id)}`)
    },
  }
}
