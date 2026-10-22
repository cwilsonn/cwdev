import { createAuthClient } from 'better-auth/client'

// The plain (non-reactive) client: its session store is a module-level singleton, which on the server would be
// shared by every request. Session state lives in `useAuth()` (`useState`) instead; this client is only used
// for actions, from the browser.
const authClient = createAuthClient()

export const useAuthClient = () => authClient
