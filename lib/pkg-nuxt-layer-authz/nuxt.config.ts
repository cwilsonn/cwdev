export default defineNuxtConfig({
  runtimeConfig: {
    // Server only (private): the roles matrix must never reach the browser. See `InitialRolesConfig` in src/initialRoles.ts.
    // Left empty on purpose; the layer always seeds the `admin` and default (`user`) roles itself. Used on first boot only.
    // Custom actions per entity beyond view/create/edit/delete (see `ActionCatalog` in src/catalog.ts), from the same
    // `as const` that augments `PermissionCatalog`. Empty = not declared: any well-formed `entity:action` is accepted.
    authz: { initialRoles: {}, actions: {} },
  },
})
