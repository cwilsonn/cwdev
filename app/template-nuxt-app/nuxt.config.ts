import { actionsConfig } from './shared/permissions'

// Profile: where data lives. 'local' (default) = browser database, no server, no auth. 'server' arrives with the server profile.
const dataMode = process.env.NUXT_PUBLIC_DATA_MODE ?? 'local'

export default defineNuxtConfig({
  extends: [
    '@cwdev/pkg-nuxt-app-ui',
    // The server profile adds the database layer, authentication, authorization and the admin pages for both (and
    // storage, as it arrives).
    ...(dataMode === 'server' ? ['@cwdev/pkg-nuxt-layer-db', '@cwdev/pkg-nuxt-layer-authn', '@cwdev/pkg-nuxt-layer-authz', '@cwdev/pkg-nuxt-layer-admin'] : [])
  ],
  // The same code runs as SSR (default) or SPA: NUXT_SSR=false.
  ssr: process.env.NUXT_SSR !== 'false',
  compatibilityDate: '2026-01-01',
  devServer: { port: 3710 },
  app: { head: { link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }] } },
  devtools: { enabled: false },
  runtimeConfig: {
    public: {
      dataMode,
      // Demo mode: demo data, one sign-in account per role (on the sign-in page too), seeded at startup. Off in
      // production unless NUXT_PUBLIC_DEMO=true.
      demo: process.env.NODE_ENV !== 'production',
      // Server profile sign-in (@cwdev/pkg-nuxt-layer-authn): every page needs a signed-in user, and visitors may register.
      auth: { requireGlobalAuth: true, signUp: true },
    },
    // Roles and what they may do (@cwdev/pkg-nuxt-layer-authz), server only. Seeded on first boot only (an empty role table); `admin` is the
    // superadmin and always exists. Entities and actions are what the entity routes and page meta check.
    ...(dataMode === 'server' && {
      authz: {
        // Custom actions per entity (shared/permissions.ts): what the role editor offers and the roles API accepts.
        actions: actionsConfig,
        initialRoles: {
          user: { description: 'Reads and edits the demo domains', permissions: { projects: ['view', 'create', 'edit'], tasks: ['view', 'create', 'edit'] } },
          viewer: { description: 'Reads the demo domains', permissions: { projects: ['view'], tasks: ['view'] } },
        },
      },
    }),
  },
  // IndexedDB does not exist on the server, so pages that read local data render in the browser only.
  routeRules: dataMode === 'local'
    ? { '/': { ssr: false }, '/projects/**': { ssr: false }, '/tasks/**': { ssr: false }, '/settings': { ssr: false } }
    : {},
  // The REST routes, seed plugin and entity handlers import the db layer, which only the server profile extends.
  ignore: dataMode === 'local' ? ['server/**'] : [],
  // `ignore` keeps the files out of the build, but Nitro's auto-import scan still lists them in .nuxt/types/nitro-imports.d.ts,
  // which drags the server code (and its missing layers) into the app's type check. No server code, no scan.
  nitro: dataMode === 'local' ? { imports: false } : {},
  // Workspace packages carry their own devDependencies; make sure the app's single copy of dexie is used (the layers dedupe vue and vue-query).
  vite: { resolve: { dedupe: ['dexie'] } },
})
