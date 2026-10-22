export default defineNuxtConfig({
  runtimeConfig: {
    // Server only (private): the roles matrix must never reach the browser. See `RolesConfig` in src/roleSync.ts.
    // Left empty on purpose; the layer always creates the `admin` and default (`user`) roles itself.
    authz: { roles: {} },
  },
})
