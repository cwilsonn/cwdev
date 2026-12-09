import type { PaletteRegistry } from '../composables/useCommandPalette'

/** Per-request registry (functions cannot live in useState, which is serialised for SSR). */
export default defineNuxtPlugin(() => {
  const registry: PaletteRegistry = { sources: shallowReactive(new Map()) }
  return { provide: { commandPalette: registry } }
})
