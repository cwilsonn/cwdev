import { useMediaQuery } from '@vueuse/core'
import type { MaybeRefOrGetter } from 'vue'

/**
 * `useMediaQuery` that hydrates cleanly. The server cannot know the viewport and renders `false`, but vueuse reads
 * `matchMedia` synchronously, so the browser's first render would differ and Vue logs a hydration mismatch. While
 * hydrating server-rendered HTML this stays `false` until mounted. Client-only routes and client-side navigation
 * have no server HTML to match, so they get the real value straight away.
 */
export function useHydrationSafeMediaQuery(query: MaybeRefOrGetter<string>) {
  const nuxtApp = useNuxtApp()
  const matches = useMediaQuery(query)
  const hydrated = ref(!(nuxtApp.isHydrating && nuxtApp.payload.serverRendered))
  onMounted(() => { hydrated.value = true })
  return computed(() => hydrated.value && matches.value)
}
