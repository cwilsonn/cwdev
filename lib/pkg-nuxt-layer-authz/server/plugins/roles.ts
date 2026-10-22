/** Seeds `runtimeConfig.authz.roles` once the database schema is ready (see `dbReady` in the db layer; never awaited here). */
export default defineNitroPlugin(() => {
  startRoleSync(useRuntimeConfig().authz?.roles)
})
