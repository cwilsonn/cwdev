import type { Ref } from 'vue'
import { listOptionsToQuery, type ListOptions, type ListResponse } from '@cwdev/pkg-ts-core'
import type { ManagedUser } from '../../shared/types/admin'

/**
 * Accounts through `/api/admin/users` (server-checked: `users:view`, `users:create`, `users:edit`, `users:delete`).
 * `getList` takes the route-synced list options; `getOne` has the shape `useDetailSelection` expects. A write
 * refreshes every fetched admin view (they are small) and throws the server's refusal for the caller to toast.
 */
export function useAdminUsers() {
  const getList = (options: Ref<ListOptions<ManagedUser, any>>) => {
    const query = computed(() => listOptionsToQuery(options.value))
    return useFetch<ListResponse<ManagedUser>>(() => `/api/admin/users${query.value ? `?${query.value}` : ''}`, { key: computed(() => `admin-users:${query.value}`), dedupe: 'defer' })
  }

  // A missing record resolves to null (not an error), so `useDetailSelection` drops a stale id from the URL.
  const getOne = (id: Ref<string | null>) => {
    const fetchOne = useRequestFetch()
    const res = useAsyncData(() => `admin-user:${id.value ?? ''}`, () => (id.value
      ? fetchOne<ManagedUser>(`/api/admin/users/${id.value}`).catch((e: { statusCode?: number }) => { if (e?.statusCode === 404) return null; throw e })
      : Promise.resolve(null)))
    return {
      data: computed(() => (res.status.value === 'success' ? res.data.value ?? null : undefined)),
      isSuccess: computed(() => res.status.value === 'success'),
      isPending: computed(() => res.status.value === 'pending' || res.status.value === 'idle'),
      error: res.error,
    }
  }

  const assignableRoles = () => useFetch<string[]>('/api/admin/assignable-roles', { key: 'admin-assignable-roles', default: () => [] })

  const write = async <T>(request: () => Promise<T>): Promise<T> => {
    const result = await request()
    await refreshNuxtData()
    return result
  }

  return {
    getList,
    getOne,
    assignableRoles,
    create: (input: { email: string, name?: string, role: string }) =>
      write(() => $fetch<ManagedUser & { resetLink: 'requested' | 'no-base-url' }>('/api/admin/users', { method: 'POST', body: input })),
    setRole: (id: string, role: string) => write(() => $fetch<ManagedUser>(`/api/admin/users/${id}/role`, { method: 'PUT', body: { role } })),
    setBanned: (id: string, banned: boolean, reason?: string) => write(() => $fetch<ManagedUser>(`/api/admin/users/${id}/ban`, { method: 'PUT', body: { banned, reason } })),
    remove: (id: string) => write(() => $fetch(`/api/admin/users/${id}`, { method: 'DELETE' })),
  }
}
