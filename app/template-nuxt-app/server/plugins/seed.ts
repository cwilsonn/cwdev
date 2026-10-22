/**
 * Roles are seeded everywhere (idempotent). The demo data and the development accounts only outside production.
 * Migrations run in their own plugin; wait for the schema to exist before looking.
 */
export default defineNitroPlugin(async () => {
  const production = process.env.NODE_ENV === 'production'
  for (let i = 0; i < 20; i++) {
    try {
      await seedRoles()
      if (production) return
      if (!(await hasProjects())) await seedDemoData()
      await seedDevAccounts()
      return
    } catch { await new Promise(r => setTimeout(r, 250)) }
  }
})
