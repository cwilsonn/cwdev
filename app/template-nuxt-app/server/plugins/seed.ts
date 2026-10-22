/**
 * Roles are seeded everywhere (idempotent). The demo data and demo accounts follow `runtimeConfig.public.demo`
 * (on outside production), the same switch that shows the accounts on the sign-in page.
 * Migrations run in their own plugin; wait for the schema to exist before looking.
 */
export default defineNitroPlugin(async () => {
  const { demo } = useRuntimeConfig().public
  let lastError: unknown
  for (let i = 0; i < 20; i++) {
    try {
      await seedRoles()
      if (!demo) return
      if (!(await hasProjects())) await seedDemoData()
      await seedDemoAccounts()
      return
    } catch (error) {
      lastError = error
      await new Promise(r => setTimeout(r, 250))
    }
  }
  console.error('[seed] gave up after 20 attempts', lastError)
})
