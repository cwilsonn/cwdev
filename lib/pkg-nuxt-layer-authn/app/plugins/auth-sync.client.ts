import { sessionChanged } from '../../src/session'

/** Do not ask the server more often than this when the tab regains focus. */
const RECHECK_MS = 10_000

/**
 * Keeps an open tab honest about who is signed in:
 *  - another tab signed in or out (BroadcastChannel): re-read the session, then react;
 *  - the tab comes back to the foreground: re-read it, and react only if the user or their role changed (the
 *    session expired, they signed out on another device, an admin changed their role).
 * "React" = clear Nuxt data, call `auth:changed` (authz and the app drop what belonged to the previous user),
 * then re-run the route guard on the page that is open (a signed-out tab on a protected page goes to sign-in).
 */
export default defineNuxtPlugin((nuxtApp) => {
  const react = async () => {
    await notifyAuthChanged()
    const target = useAuthGuard().targetFor(useRoute())
    if (target) {
      clearError()
      await navigateTo(target)
    }
  }

  useAuthSync().onAnnounced(() => nuxtApp.runWithContext(async () => {
    await refreshSession()
    await react()
  }))

  let lastCheck = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < RECHECK_MS) return
    lastCheck = Date.now()
    nuxtApp.runWithContext(async () => {
      const before = useSessionUser().value
      await refreshSession()
      if (sessionChanged(before, useSessionUser().value)) await react()
    })
  })
})
