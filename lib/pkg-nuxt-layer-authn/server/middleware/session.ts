/**
 * Fills the session contract an authorization layer reads (authz types it as `AuthContext`; authn stays
 * independent of it): `event.context.auth = { user: { id, role } }` for a signed-in
 * request, `null` otherwise. Asset and auth-endpoint requests skip the lookup (better-auth resolves its own).
 */
export default defineEventHandler(async (event) => {
  const path = event.path
  if (path.startsWith('/api/auth/') || path.startsWith('/_nuxt/') || path.startsWith('/__nuxt')) return
  const session = await auth.api.getSession({ headers: event.headers })
  event.context.auth = session ? { user: { id: session.user.id, role: session.user.role } } : null
})
