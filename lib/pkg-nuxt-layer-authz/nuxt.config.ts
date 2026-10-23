export default defineNuxtConfig({
  runtimeConfig: {
    // Server only (private): the roles matrix must never reach the browser. See `InitialRolesConfig` in src/initialRoles.ts.
    // Left empty on purpose; the layer always seeds the `admin` and default (`user`) roles itself. Used on first boot only.
    authz: { initialRoles: {} },
  },
})
