import { listOptionsFromQuery, listOptionsToQuery, type ListOptions, type ListQueryParseOptions } from '@cw/pkg-ts-core'

/**
 * `ListOptions` kept in the URL query string with the shared wire format, so a filtered, sorted, paged
 * list is a link you can share or reload. Only values that differ from `defaults` are written.
 *
 *   const options = useRouteListOptions<Task>({ page: 1, perPage: 15, orderBy: { due: 'asc' } }, { coerceFilter })
 *   // bind to <AppTable v-model:list-options="options">; change it and the URL follows
 */
export function useRouteListOptions<T extends object>(defaults: ListOptions<T, any>, parseOptions: ListQueryParseOptions = {}) {
  const route = useRoute()
  const router = useRouter()

  const rawQuery = () => route.fullPath.split('?')[1]?.split('#')[0] ?? ''
  const fromRoute = (): ListOptions<T, any> => ({ ...defaults, ...(listOptionsFromQuery(rawQuery(), parseOptions) as ListOptions<T, any>) })
  const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

  /** Everything that differs from the defaults, as a query string. */
  function toQuery(options: ListOptions<T, any>): string {
    const diff = Object.fromEntries(Object.entries(options).filter(([k, v]) => v !== undefined && !sameValue(v, (defaults as Record<string, unknown>)[k])))
    return listOptionsToQuery(diff as ListOptions<T, any>)
  }

  const options = ref<ListOptions<T, any>>(fromRoute())

  // options -> URL
  watch(options, (value) => {
    const next = toQuery(value)
    if (next !== toQuery(fromRoute())) void router.replace(next ? `${route.path}?${next}` : route.path)
  }, { deep: true })

  // URL -> options (back/forward, links)
  watch(() => route.fullPath, () => {
    const next = fromRoute()
    if (!sameValue(toQuery(next), toQuery(options.value))) options.value = next
  })

  return options
}
