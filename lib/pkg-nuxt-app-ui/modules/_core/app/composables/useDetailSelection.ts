import type { Ref } from 'vue'

interface DetailRecord<T> {
  /** Stable key of what the pane shows: the record id, or `new`. */
  key: string
  /** The record, or null for a new one. */
  record: T | null
}

/**
 * The state behind a list page with a detail pane (`AppPageBase`'s `#detail` slot). The open record lives in the
 * URL (`?<param>=<id>`, or `?new=1` for a new one), so it survives a reload, can be linked and works with the
 * back button. Pair it with `AppTable`'s `@select` / `selected-row-id`:
 *
 * ```ts
 * const d = useDetailSelection<Project>({ param: 'project', load: id => projects.getOne(id) })
 * // <AppTable :selected-row-id="d.selectedId.value" @select="(_e, row) => d.select(row.original)" />
 * // <AppPageBase :detail-open="d.open.value" @close-detail="d.close">
 * //   <template #detail><Editor v-if="d.shown.value" :key="d.shownKey.value" :record="d.shown.value.record" /></template>
 * ```
 *
 * - `shown` keeps the last record rendered while the pane slides shut (it would otherwise empty mid-slide) and
 *   is cleared on an opening whose record has not loaded yet (so the previous record never flashes).
 * - `shownKey` changes on every opening, so each opening starts a fresh form (a new-record form must not keep
 *   what was typed last time).
 * - An id in the URL that no longer exists (deleted here or elsewhere) is removed from it.
 */
export function useDetailSelection<T extends { id: string }>(options: {
  /** Query parameter holding the open record's id. */
  param?: string
  /** Loads a record by id; an entity composable's `getOne`. */
  load: (id: Ref<string | null>) => { data: Ref<T | null | undefined>, isSuccess: Ref<boolean> }
}) {
  const param = options.param ?? 'id'
  const route = useRoute()
  const router = useRouter()

  const selectedId = computed(() => (route.query[param] ? String(route.query[param]) : null))
  const creating = computed(() => route.query.new === '1')
  const open = computed(() => creating.value || !!selectedId.value)
  const selected = options.load(selectedId)

  const setQuery = (patch: Record<string, string | undefined>) => router.push({ query: { ...route.query, ...patch } })
  const select = (record: { id: string }) => setQuery({ [param]: record.id, new: undefined })
  const startNew = () => setQuery({ [param]: undefined, new: '1' })
  const close = () => setQuery({ [param]: undefined, new: undefined })

  watch(
    () => !!selectedId.value && selected.isSuccess.value && selected.data.value === null,
    (gone) => { if (gone) void router.replace({ query: { ...route.query, [param]: undefined } }) },
  )

  const loaded = computed<DetailRecord<T> | null>(() =>
    creating.value ? { key: 'new', record: null } : selected.data.value ? { key: selected.data.value.id, record: selected.data.value } : null)
  // Derived, not written by a watcher: on the server a watcher runs only once, before a loader that the server awaits
  // (`useAsyncData`) has its record, so the server rendered an empty pane and the browser, which has the record in
  // the payload, the form (hydration mismatch). The remembered record is only for the slide-shut.
  const last = shallowRef<DetailRecord<T> | null>(null)
  watch(loaded, (v) => { if (v) last.value = v })
  const shown = computed(() => loaded.value ?? last.value)

  const openings = ref(0)
  watch(open, (isOpen) => {
    if (!isOpen) return
    openings.value++
    if (!loaded.value) last.value = null
  })
  const shownKey = computed(() => (shown.value ? `${shown.value.key}:${openings.value}` : null))

  return { selectedId, creating, open, shown, shownKey, select, startNew, close }
}
