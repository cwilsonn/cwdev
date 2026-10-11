export default defineNuxtConfig({
  extends: ['@cw/pkg-nuxt-app-ui'],
  // The same code runs as SSR (default) or SPA: NUXT_SSR=false.
  ssr: process.env.NUXT_SSR !== 'false',
  compatibilityDate: '2026-01-01',
  devServer: { port: 3710 },
  devtools: { enabled: false },
})
