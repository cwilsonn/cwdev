/** better-auth's catch-all handler: sign-in/up/out, get-session, password reset, admin. */
export default defineEventHandler(event => auth.handler(toWebRequest(event)))
