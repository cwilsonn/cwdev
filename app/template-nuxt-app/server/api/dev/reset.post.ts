/** Development only: replace all data with the demo set. */
export default defineEventHandler(async () => {
  if (process.env.NODE_ENV === 'production') throw createError({ statusCode: 404 })
  await seedDemoData()
  return { ok: true }
})
