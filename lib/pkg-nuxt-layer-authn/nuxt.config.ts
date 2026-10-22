export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      auth: {
        // Who may open a page that does not say otherwise (`definePageMeta({ auth })`): 'required' sends a
        // signed-out visitor to /auth/login, 'public' lets everyone in. `/auth/**` is always guest-only.
        defaultAccess: 'required',
      },
    },
  },
})
