import DemoAccounts from '../components/DemoAccounts.vue'

// Server profile in demo mode: offer the demo accounts on the sign-in page. The authn layer renders whatever is
// registered as `$authLoginExtra`, so this file (and the component) need no authn imports and the local profile,
// which has no sign-in, is unaffected.
export default defineNuxtPlugin(() => {
  const { dataMode, demo } = useRuntimeConfig().public
  if (dataMode !== 'server' || !demo) return
  return { provide: { authLoginExtra: markRaw(DemoAccounts) } }
})
