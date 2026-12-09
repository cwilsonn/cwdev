/**
 * Demo mode (`runtimeConfig.public.demo`, on outside production): once the schema is ready, seed the demo data and
 * the demo accounts. Roles are not seeded here: the authz layer does that from `runtimeConfig.authz.initialRoles`, on first boot.
 * Chained on `dbReady`, not awaited: plugins run one after another, so waiting on the migrate plugin could deadlock.
 */
export default defineNitroPlugin(() => {
  if (!useRuntimeConfig().public.demo) return
  dbReady
    .then(async () => {
      if (!(await hasProjects())) await seedDemoData()
      await seedDemoAccounts()
    })
    .catch(error => console.error('[seed] demo seed failed', error))
})
