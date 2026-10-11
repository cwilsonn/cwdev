import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  modules: ['@nuxt/ui'],
  // Tailwind + Nuxt UI entry. An app adds its own css only for extra tokens; it must not import these again.
  css: [fileURLToPath(new URL('./app/assets/css/main.css', import.meta.url))],
})
