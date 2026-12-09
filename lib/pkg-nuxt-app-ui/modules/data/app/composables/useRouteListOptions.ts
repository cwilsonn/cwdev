import { listOptionsFromQuery, listOptionsToQuery, type ListOptions, type ListQueryParseOptions } from '@cwdev/pkg-ts-core'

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

  // Query params that belong to the list; everything else (e.g. ?task=...) is preserved untouched.
  const LIST_KEY = /^(page|perPage|keyword|orderBy|filter|where|select)(\[|$)/
  const allParams = () => (route.fullPath.split('?')[1]?.split('#')[0] ?? '').split('&').filter(Boolean)
  const keyOf = (param: string) => decodeURIComponent(param.split('=')[0] ?? '')
  const rawQuery = () => allParams().filter(p => LIST_KEY.test(keyOf(p))).join('&')
  const otherParams = () => allParams().filter(p => !LIST_KEY.test(keyOf(p)))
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
    // `value` is UnwrapRef<ListOptions<T>>, which TypeScript cannot resolve for a generic T: it is a ListOptions.
    const next = toQuery(value as ListOptions<T, any>)
    if (next !== toQuery(fromRoute())) {
      const qs = [next, ...otherParams()].filter(Boolean).join('&')
      void router.replace(qs ? `${route.path}?${qs}` : route.path)
    }
  }, { deep: true })

  // URL -> options (back/forward, links)
  watch(() => route.fullPath, () => {
    const next = fromRoute()
    if (!sameValue(toQuery(next), toQuery(options.value as ListOptions<T, any>))) options.value = next
  })

  return options
}
