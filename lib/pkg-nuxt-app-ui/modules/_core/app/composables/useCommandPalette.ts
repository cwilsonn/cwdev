import type { CommandPaletteGroup } from '@nuxt/ui'
import type { Ref } from 'vue'

export type PaletteGroup = CommandPaletteGroup<Record<string, unknown>>
export type PaletteSource = () => PaletteGroup | PaletteGroup[] | null | undefined

export interface PaletteSourceOptions {
  /** While true, the palette shows its loading state (e.g. a server search in flight). */
  loading?: () => boolean
}

export interface PaletteRegistry {
  sources: Map<string, PaletteSource>
  loading: Map<string, () => boolean>
  /** Whether the palette is open. */
  open: Ref<boolean>
  /** What the user has typed. */
  searchTerm: Ref<string>
}

/**
 * Add groups to the global command palette (⌘K). The getter is read reactively, so groups follow
 * the data they are built from; they are removed when the calling scope is disposed.
 *
 *   useCommandPalette().register('tasks', () => ({ id: 'tasks', label: 'Tasks', items: tasks.value.map(...) }))
 *
 * `open` and `searchTerm` let a source load lazily (watch `open`: the palette lives in the layout, so data it
 * awaited would delay every page) and search on the server (watch `searchTerm`, give the group `ignoreFilter`).
 */
export function useCommandPalette() {
  const { $commandPalette } = useNuxtApp()

  function register(id: string, source: PaletteSource, options: PaletteSourceOptions = {}): () => void {
    $commandPalette.sources.set(id, source)
    if (options.loading) $commandPalette.loading.set(id, options.loading)
    const unregister = () => {
      $commandPalette.sources.delete(id)
      $commandPalette.loading.delete(id)
    }
    if (getCurrentScope()) onScopeDispose(unregister)
    return unregister
  }

  const groups = computed<PaletteGroup[]>(() =>
    [...$commandPalette.sources.values()].flatMap(source => source() ?? []),
  )
  const loading = computed(() => [...$commandPalette.loading.values()].some(isLoading => isLoading()))

  return { register, groups, loading, open: $commandPalette.open, searchTerm: $commandPalette.searchTerm }
}
