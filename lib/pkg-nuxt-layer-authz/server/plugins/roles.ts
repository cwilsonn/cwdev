/** Seeds `runtimeConfig.authz.initialRoles` on first boot, once the database schema is ready (see `dbReady` in the db layer; never awaited here). */
export default defineNitroPlugin(() => {
  seedInitialRoles(useRuntimeConfig().authz?.initialRoles, actionCatalog())
})
