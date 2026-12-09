import type { Ref } from 'vue'
import type { AdminRole, PermissionCatalogView } from '../../shared/types/admin'

/**
 * Roles through `/api/admin/roles` (reading needs `roles:view`; every write is the admin's alone, see the routes).
 * `getOne` has the shape `useDetailSelection` expects. A write refreshes every fetched admin view.
 */
export function useAdminRoles() {
  const getAll = () => useFetch<AdminRole[]>('/api/admin/roles', { key: 'admin-roles', default: () => [] })
  const catalog = () => useFetch<PermissionCatalogView>('/api/admin/permissions', { key: 'admin-permission-catalog', default: () => ({ declared: false, entities: [] }) })

  // A missing record resolves to null (not an error), so `useDetailSelection` drops a stale id from the URL.
  const getOne = (id: Ref<string | null>) => {
    const fetchOne = useRequestFetch()
    const res = useAsyncData(() => `admin-role:${id.value ?? ''}`, () => (id.value
      ? fetchOne<AdminRole>(`/api/admin/roles/${id.value}`).catch((e: { statusCode?: number }) => { if (e?.statusCode === 404) return null; throw e })
      : Promise.resolve(null)))
    return {
      data: computed(() => (res.status.value === 'success' ? res.data.value ?? null : undefined)),
      isSuccess: computed(() => res.status.value === 'success'),
      isPending: computed(() => res.status.value === 'pending' || res.status.value === 'idle'),
      error: res.error,
    }
  }

  const write = async <T>(request: () => Promise<T>): Promise<T> => {
    const result = await request()
    await refreshNuxtData()
    return result
  }

  return {
    getAll,
    getOne,
    catalog,
    create: (input: { name: string, description?: string }) => write(() => $fetch<AdminRole>('/api/admin/roles', { method: 'POST', body: input })),
    update: (id: string, input: { description?: string | null, permissions?: string[] }) => write(() => $fetch<AdminRole>(`/api/admin/roles/${id}`, { method: 'PATCH', body: input })),
    remove: (id: string) => write(() => $fetch(`/api/admin/roles/${id}`, { method: 'DELETE' })),
  }
}
