// Sub-layers live in modules/ (mdpm/Satsuma convention); an app extends this package as a whole,
// or one sub-layer by path: '@cwdev/pkg-nuxt-app-ui/modules/<name>/nuxt.config.ts'.
export default defineNuxtConfig({
  extends: ['./modules/_core', './modules/dialogs', './modules/split', './modules/data'],
  vite: {
    // One copy of each in the app (workspace packages carry their own devDependencies, so a link: consumer could get two).
    resolve: { dedupe: ['vue', '@tanstack/vue-query'] },
    // Vite refuses unknown Host headers; allow a local alias such as my-app.local.
    server: { allowedHosts: ['.local', '.test'] },
  },
})
