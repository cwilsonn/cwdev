import { AUTH_DEFAULTS } from './src/config'

export default defineNuxtConfig({
  // The layer's options (see `AuthConfig` in src/config.ts). Set them in the app's own `runtimeConfig.public.auth`.
  runtimeConfig: { public: { auth: { ...AUTH_DEFAULTS } } },
})
