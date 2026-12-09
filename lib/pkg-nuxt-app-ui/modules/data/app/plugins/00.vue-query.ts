import { QueryClient, VueQueryPlugin, dehydrate, hydrate, type DehydratedState } from '@tanstack/vue-query'

declare module '#app' {
  interface RuntimeNuxtHooks {
    /** Raised by an authentication layer when the signed-in user changes (identical declaration there). */
    'auth:changed': () => void | Promise<void>
  }
}

/**
 * The app's one QueryClient (also `$queryClient`). State is dehydrated into the payload on the server and hydrated in
 * the browser. When the signed-in user changes in place (`auth:changed`, raised by an authn layer) everything cached
 * for the previous user is dropped. Named so a plugin that needs the client can list it in `dependsOn`: Nuxt does not
 * order plugins across layers by file name.
 */
export default defineNuxtPlugin({
  name: 'cw-vue-query',
  setup(nuxtApp) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: false, retry: 1 } },
    })
    nuxtApp.vueApp.use(VueQueryPlugin, { queryClient })

    if (import.meta.server) {
      nuxtApp.hooks.hook('app:rendered', () => { nuxtApp.payload.vueQuery = dehydrate(queryClient) })
    } else if (nuxtApp.payload.vueQuery) {
      hydrate(queryClient, nuxtApp.payload.vueQuery as DehydratedState)
    }
    nuxtApp.hook('auth:changed', () => queryClient.clear())
    return { provide: { queryClient } }
  },
})
