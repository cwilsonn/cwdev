// Local profile only: there is no authorization layer, so register a demo resolver through the same
// `$shellPermissions` hook the authz layer uses. The string 'secret' is denied, so guarded items are hidden.
export default defineNuxtPlugin(() => {
  if (useRuntimeConfig().public.dataMode !== 'local') return
  return { provide: { shellPermissions: { allows: (permission?: unknown) => permission !== 'secret' } } }
})
