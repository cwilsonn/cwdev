/**
 * `nuxt task run auth:grant-admin --payload '{"email":"you@example.com"}'` against the running dev server. Promotes
 * an existing account (verified or not: whoever runs this is the operator). `"create":true` makes the account when
 * there is none, with `"name"` optional, and emails its owner a link to set a password (needs `BETTER_AUTH_URL`; without it the owner uses "Forgot password"). Development only: Nitro
 * serves tasks to the CLI from the dev server, so a deployed server uses `runtimeConfig.authn.bootstrapAdmins`.
 */
export default defineTask({
  meta: { name: 'auth:grant-admin', description: 'Make a user a superadmin; with create=true, make the account first' },
  async run({ payload }) {
    const { email, name, create } = (payload ?? {}) as { email?: unknown, name?: unknown, create?: unknown }
    if (typeof email !== 'string' || !email.includes('@')) throw new Error('payload.email is required: --payload \'{"email":"you@example.com"}\'')
    // `--payload.create=true` arrives as the string "true".
    const result = await grantAdmin({ email, name: typeof name === 'string' ? name : undefined, create: create === true || create === 'true', requireVerified: false })
    return { result }
  },
})
