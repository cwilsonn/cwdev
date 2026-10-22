// Other tabs of the same browser share the session cookie, so one tab signing in or out changes them all. The
// acting tab announces it here; the others re-read the session (see plugins/auth-sync.client.ts).
const CHANNEL = 'cw-authn'
let channel: BroadcastChannel | null | undefined

function getChannel(): BroadcastChannel | null {
  if (channel === undefined) channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
  return channel
}

export function useAuthSync() {
  return {
    /** Tell the other tabs that the signed-in user changed (browser only; a no-op without BroadcastChannel). */
    announce: () => getChannel()?.postMessage('changed'),
    /** Run `fn` when another tab announces a change. */
    onAnnounced: (fn: () => void) => getChannel()?.addEventListener('message', fn),
  }
}
