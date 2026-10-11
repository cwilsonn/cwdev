import type { ListOptions } from '@cw/pkg-ts-core'
import type { MaybeRefOrGetter } from 'vue'
import type { IRestApiService } from '../http/index.ts'
import { resolvePath, useApi } from '../vue.ts'
import { createHttpEntityClient } from './entity.ts'
import { useEntity, type UseEntityOptions, type UseEntityReturn } from './use-entity.ts'

export interface UseRestResourceOptions extends UseEntityOptions {
  /** Defaults to the service registered with `createApi`. */
  api?: IRestApiService
}

/** `useEntity` over the REST conventions of `createHttpEntityClient`; the path doubles as the query key. */
export function useRestResource<
  T extends { id: string },
  TCreate = Partial<Omit<T, 'id'>>,
  TUpdate extends { id: string } = Partial<T> & { id: string },
  TFilter extends object = Partial<Record<string & keyof T, unknown>>,
>(path: MaybeRefOrGetter<string>, { api, ...entityOptions }: UseRestResourceOptions = {}): UseEntityReturn<T, TCreate, TUpdate, TFilter> {
  const client = createHttpEntityClient<T, TCreate, TUpdate>(api ?? useApi(), path)
  return useEntity<T, TCreate, TUpdate, TFilter>(client, () => resolvePath(path), entityOptions)
}

/** Just the paged, reactive list for a REST path. */
export function useListQuery<
  T extends { id: string },
  TFilter extends object = Partial<Record<string & keyof T, unknown>>,
>(path: MaybeRefOrGetter<string>, initial?: ListOptions<T, TFilter>, options: UseRestResourceOptions = {}) {
  return useRestResource<T, Partial<Omit<T, 'id'>>, Partial<T> & { id: string }, TFilter>(path, options).getList(initial)
}
