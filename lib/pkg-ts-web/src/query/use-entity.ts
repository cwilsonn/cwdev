import {
  keepPreviousData, useMutation, useQuery, useQueryClient,
  type UseMutationReturnType, type UseQueryOptions, type UseQueryReturnType,
} from '@tanstack/vue-query'
import { MAX_PER_PAGE, type ListFilter, type ListOptions, type ListResponse } from '@cwdev/pkg-ts-core'
import { computed, onServerPrefetch, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import type { EntityClient } from './entity.ts'

export interface UseEntityOptions {
  /**
   * Server rendering. `false` (default): queries do not run on the server, so the server renders the loading state
   * the browser starts with and nothing mismatches. `true`: the server waits for each query (`onServerPrefetch`) so
   * the HTML contains the data; dehydrate/hydrate the QueryClient so the browser reuses it.
   */
  ssr?: boolean
  /** Testing aid: pretend to be on the server. Defaults to `typeof window === 'undefined'`. */
  server?: boolean
  /** Runs after every successful create/update/save/remove, after the queries were invalidated. */
  onSuccess?: () => unknown
  onError?: (error: Error) => unknown
}

/** vue-query options the composable controls itself are left out. */
export type QueryOptionsFor<TData> = Omit<UseQueryOptions<TData, Error>, 'queryKey' | 'queryFn' | 'enabled'> & {
  enabled?: MaybeRefOrGetter<boolean>
}

type Mutation<TData, TVars> = UseMutationReturnType<TData, Error, TVars, unknown>

/** Explicit so the emitted declarations do not depend on vue-query's internal paths. */
export interface UseEntityReturn<T extends { id: string }, TCreate, TUpdate extends { id: string }, TFilter extends object> {
  getOne: (id: MaybeRefOrGetter<string | null | undefined>, queryOptions?: QueryOptionsFor<T | null>) => UseQueryReturnType<T | null, Error>
  getList: (initial?: ListOptions<T, TFilter>, queryOptions?: QueryOptionsFor<ListResponse<T>>) => UseQueryReturnType<ListResponse<T>, Error> & { options: Ref<ListOptions<T, TFilter>> }
  getAll: (initial?: Omit<ListOptions<T, TFilter>, 'page' | 'perPage'>, queryOptions?: QueryOptionsFor<T[]>) => UseQueryReturnType<T[], Error> & { options: Ref<Omit<ListOptions<T, TFilter>, 'page' | 'perPage'>> }
  createAsync: (data: TCreate) => Promise<T>
  updateAsync: (data: TUpdate) => Promise<T>
  saveAsync: (data: TCreate | TUpdate) => Promise<T>
  deleteAsync: (id: string) => Promise<void>
  /** Invalidate every query of this entity. */
  refetch: () => Promise<void>
  createQuery: Mutation<T, TCreate>
  updateQuery: Mutation<T, TUpdate>
  saveQuery: Mutation<T, TCreate | TUpdate>
  deleteQuery: Mutation<void, string>
  isCreating: ComputedRef<boolean>
  isUpdating: ComputedRef<boolean>
  isSaving: ComputedRef<boolean>
  isDeleting: ComputedRef<boolean>
  isMutating: ComputedRef<boolean>
  mutateError: ComputedRef<Error | null>
  createError: ComputedRef<Error | null>
  updateError: ComputedRef<Error | null>
  saveError: ComputedRef<Error | null>
  deleteError: ComputedRef<Error | null>
}

const DEFAULT_LIST: ListOptions<any, any> = { page: 1, perPage: 15 }

/**
 * vue-query composables over any `EntityClient`. All queries live under the `[key]` prefix and every
 * mutation invalidates it, so lists, details and counts of one entity refresh together.
 */
export function useEntity<
  T extends { id: string },
  TCreate = Partial<Omit<T, 'id'>>,
  TUpdate extends { id: string } = Partial<T> & { id: string },
  TFilter extends object = ListFilter<T>,
>(client: EntityClient<T, TCreate, TUpdate>, key: MaybeRefOrGetter<string>, entityOptions: UseEntityOptions = {}): UseEntityReturn<T, TCreate, TUpdate, TFilter> {
  const queryClient = useQueryClient()
  const prefix = computed(() => toValue(key))
  const onServer = entityOptions.server ?? typeof window === 'undefined'
  const serverOff = onServer && !entityOptions.ssr
  /** Wire a query into server rendering according to the `ssr` option. */
  function ssrWire<Q extends { suspense: () => Promise<unknown> }>(query: Q): Q {
    if (onServer && entityOptions.ssr) onServerPrefetch(async () => { await query.suspense() })
    return query
  }

  const invalidate = (): Promise<void> => queryClient.invalidateQueries({ queryKey: [prefix.value] })
  const mutationHooks = {
    onSuccess: async () => {
      await invalidate()
      await entityOptions.onSuccess?.()
    },
    onError: (error: Error) => entityOptions.onError?.(error),
  }

  /** One entity by id; idle while `id` is empty. Resolves `null` when it does not exist. */
  function getOne(id: MaybeRefOrGetter<string | null | undefined>, queryOptions: QueryOptionsFor<T | null> = {}) {
    return ssrWire(useQuery<T | null, Error>({
      ...queryOptions,
      queryKey: [prefix, 'one', id],
      queryFn: ({ signal }) => client.get(toValue(id) as string, { signal }),
      enabled: computed(() => !serverOff && !!toValue(id) && (queryOptions.enabled === undefined || !!toValue(queryOptions.enabled))),
    }))
  }

  /**
   * A page of entities. Change `options.value` (page, filter, keyword, orderBy...) to refetch; the
   * previous page stays visible while the next one loads.
   */
  function getList(initial?: ListOptions<T, TFilter>, queryOptions: QueryOptionsFor<ListResponse<T>> = {}) {
    const options = ref({ ...DEFAULT_LIST, ...initial }) as Ref<ListOptions<T, TFilter>>
    const query = ssrWire(useQuery<ListResponse<T>, Error>({
      refetchOnWindowFocus: false,
      placeholderData: keepPreviousData,
      ...queryOptions,
      queryKey: [prefix, 'list', options],
      queryFn: ({ signal }) => client.list(options.value, { signal }),
      enabled: computed(() => !serverOff && (queryOptions.enabled === undefined || !!toValue(queryOptions.enabled))),
    }))
    return { ...query, options }
  }

  /** Every entity up to the contract's page cap (`MAX_PER_PAGE`); for small reference lists and pickers. */
  function getAll(initial: Omit<ListOptions<T, TFilter>, 'page' | 'perPage'> = {}, queryOptions: QueryOptionsFor<T[]> = {}) {
    const options = ref({ ...initial }) as Ref<Omit<ListOptions<T, TFilter>, 'page' | 'perPage'>>
    const query = ssrWire(useQuery<T[], Error>({
      refetchOnWindowFocus: false,
      ...queryOptions,
      queryKey: [prefix, 'all', options],
      queryFn: async ({ signal }) => (await client.list({ ...options.value, page: 1, perPage: MAX_PER_PAGE } as ListOptions<T, any>, { signal })).items,
      enabled: computed(() => !serverOff && (queryOptions.enabled === undefined || !!toValue(queryOptions.enabled))),
    }))
    return { ...query, options }
  }

  const createQuery = useMutation({ mutationFn: (data: TCreate) => client.create(data), ...mutationHooks })
  const updateQuery = useMutation({ mutationFn: (data: TUpdate) => client.update(data), ...mutationHooks })
  const saveQuery = useMutation({
    /** Update when the payload has an `id`, otherwise create. */
    mutationFn: (data: TCreate | TUpdate) => ('id' in (data as object) && (data as TUpdate).id
      ? client.update(data as TUpdate)
      : client.create(data as TCreate)),
    ...mutationHooks,
  })
  const deleteQuery = useMutation({ mutationFn: (id: string) => client.remove(id), ...mutationHooks })
  const mutations = [createQuery, updateQuery, saveQuery, deleteQuery]

  return {
    getOne,
    getList,
    getAll,
    createAsync: createQuery.mutateAsync,
    updateAsync: updateQuery.mutateAsync,
    saveAsync: saveQuery.mutateAsync,
    deleteAsync: deleteQuery.mutateAsync,
    refetch: invalidate,
    createQuery,
    updateQuery,
    saveQuery,
    deleteQuery,
    isCreating: computed(() => createQuery.isPending.value),
    isUpdating: computed(() => updateQuery.isPending.value),
    isSaving: computed(() => saveQuery.isPending.value),
    isDeleting: computed(() => deleteQuery.isPending.value),
    isMutating: computed(() => mutations.some(m => m.isPending.value)),
    mutateError: computed(() => mutations.map(m => m.error.value).find(Boolean) ?? null),
    createError: computed(() => createQuery.error.value),
    updateError: computed(() => updateQuery.error.value),
    saveError: computed(() => saveQuery.error.value),
    deleteError: computed(() => deleteQuery.error.value),
  }
}
