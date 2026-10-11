// Sub-layers live in modules/ (mdpm/Satsuma convention); an app extends this package as a whole,
// or one sub-layer by path: '@cw/pkg-nuxt-app-ui/modules/<name>/nuxt.config.ts'.
export default defineNuxtConfig({
  extends: ['./modules/shell', './modules/dialogs', './modules/split', './modules/toolbar', './modules/data'],
})
