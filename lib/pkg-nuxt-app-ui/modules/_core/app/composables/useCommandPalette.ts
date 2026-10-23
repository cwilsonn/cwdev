import type { CommandPaletteGroup } from '@nuxt/ui'

export type PaletteGroup = CommandPaletteGroup<Record<string, unknown>>
export type PaletteSource = () => PaletteGroup | PaletteGroup[] | null | undefined

export interface PaletteRegistry {
  sources: Map<string, PaletteSource>
}

/**
 * Add groups to the global command palette (⌘K). The getter is read reactively, so groups follow
 * the data they are built from; they are removed when the calling scope is disposed.
 *
 *   useCommandPalette().register('tasks', () => ({ id: 'tasks', label: 'Tasks', items: tasks.value.map(...) }))
 */
export function useCommandPalette() {
  const { $commandPalette } = useNuxtApp()

  function register(id: string, source: PaletteSource): () => void {
    $commandPalette.sources.set(id, source)
    const unregister = () => { $commandPalette.sources.delete(id) }
    if (getCurrentScope()) onScopeDispose(unregister)
    return unregister
  }

  const groups = computed<PaletteGroup[]>(() =>
    [...$commandPalette.sources.values()].flatMap(source => source() ?? []),
  )

  return { register, groups }
}
