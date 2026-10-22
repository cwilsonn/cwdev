/** First run: an empty database gets the demo data, and the roles and development accounts (not in production). */
export default defineNitroPlugin(async () => {
  if (process.env.NODE_ENV === 'production') return
  // Migrations run in their own plugin; wait for the schema to exist before looking.
  for (let i = 0; i < 20; i++) {
    try {
      if (!(await hasProjects())) await seedDemoData()
      await seedAccess()
      return
    } catch { await new Promise(r => setTimeout(r, 250)) }
  }
})
