import { AUTH_DEFAULTS } from './src/config'

export default defineNuxtConfig({
  // The layer's options (see `AuthConfig` in src/config.ts). Set them in the app's own `runtimeConfig.public.auth`.
  runtimeConfig: {
    public: { auth: { ...AUTH_DEFAULTS } },
    // Server only. The first admin (see src/bootstrap.ts): an email, or several separated by commas. Empty by default.
    authn: { bootstrapAdmins: '' },
  },
  // Lets `nuxt task run auth:grant-admin` reach the layer's task on the dev server.
  nitro: { experimental: { tasks: true } },
})
