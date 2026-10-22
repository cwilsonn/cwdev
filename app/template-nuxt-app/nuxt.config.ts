// Profile: where data lives. 'local' (default) = browser database, no server, no auth. 'server' arrives with the server profile.
const dataMode = process.env.NUXT_PUBLIC_DATA_MODE ?? 'local'

export default defineNuxtConfig({
  extends: [
    '@cw/pkg-nuxt-app-ui',
    // The server profile adds the database layer, authentication and authorization (and storage, as it arrives).
    ...(dataMode === 'server' ? ['@cw/pkg-nuxt-layer-db', '@cw/pkg-nuxt-layer-authn', '@cw/pkg-nuxt-layer-authz'] : [])
  ],
  // The same code runs as SSR (default) or SPA: NUXT_SSR=false.
  ssr: process.env.NUXT_SSR !== 'false',
  compatibilityDate: '2026-01-01',
  devServer: { port: 3710 },
  app: { head: { link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }] } },
  devtools: { enabled: false },
  runtimeConfig: { public: { dataMode } },
  // IndexedDB does not exist on the server, so pages that read local data render in the browser only.
  routeRules: dataMode === 'local'
    ? { '/': { ssr: false }, '/projects/**': { ssr: false }, '/tasks/**': { ssr: false }, '/settings': { ssr: false } }
    : {},
  // The REST routes, seed plugin and entity handlers import the db layer, which only the server profile extends.
  ignore: dataMode === 'local' ? ['server/**'] : [],
  // Workspace packages carry their own devDependencies; make sure the app's single copy is used (one QueryClient, one Vue).
  vite: { resolve: { dedupe: ['vue', '@tanstack/vue-query', 'dexie'] } },
})
