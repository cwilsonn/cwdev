// Local profile only: there is no authorization layer, so register a demo check through the same
// `$permissions` hook the authz layer uses. The string 'secret' is denied, so guarded items are hidden.
export default defineNuxtPlugin(() => {
  if (useRuntimeConfig().public.dataMode !== 'local') return
  return { provide: { permissions: { can: (requirement?: unknown) => requirement !== 'secret' } } }
})
