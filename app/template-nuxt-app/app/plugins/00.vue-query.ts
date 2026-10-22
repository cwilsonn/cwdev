import { QueryClient, VueQueryPlugin, dehydrate, hydrate, type DehydratedState } from '@tanstack/vue-query'

declare module '#app' {
  interface RuntimeNuxtHooks {
    /** Raised by the authn layer (server profile) when the signed-in user changes (identical declaration there). */
    'auth:changed': () => void | Promise<void>
  }
}

/** One QueryClient per app; state is dehydrated into the payload on the server and hydrated in the browser. */
export default defineNuxtPlugin((nuxtApp) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: false, retry: 1 } },
  })
  nuxtApp.vueApp.use(VueQueryPlugin, { queryClient })

  if (import.meta.server) {
    nuxtApp.hooks.hook('app:rendered', () => { nuxtApp.payload.vueQuery = dehydrate(queryClient) })
  } else if (nuxtApp.payload.vueQuery) {
    hydrate(queryClient, nuxtApp.payload.vueQuery as DehydratedState)
  }
  // A different user signs in or out in place: nothing cached for the previous one may show.
  nuxtApp.hook('auth:changed', () => queryClient.clear())
  return { provide: { queryClient } }
})
