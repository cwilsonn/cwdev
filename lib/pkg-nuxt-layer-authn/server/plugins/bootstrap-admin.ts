import { parseAdminEmails } from '../../src/bootstrap'

/**
 * `runtimeConfig.authn.bootstrapAdmins` (an email, or several separated by commas; `NUXT_AUTHN_BOOTSTRAP_ADMINS`
 * on a host) makes the first admin. It acts only while no admin exists, so leaving it set is harmless and it cannot
 * be used to take a second admin seat later. It promotes an existing account only when its email is verified (an
 * unverified one may have been registered by someone else), and otherwise creates the account and emails its owner
 * a password-reset link. Never awaited: it waits for the schema in the background (see `dbReady` in the db layer).
 */
export default defineNitroPlugin(() => {
  const { emails, invalid } = parseAdminEmails(useRuntimeConfig().authn?.bootstrapAdmins)
  for (const email of invalid) console.warn(`[authn] bootstrapAdmins: "${email}" is not an email address and is ignored`)
  if (!emails.length) return
  dbReady
    .then(async () => {
      if (await adminExists()) return
      for (const email of emails) {
        const { outcome, resetLink } = await grantAdmin({ email, create: true, requireVerified: true })
        if (outcome === 'skip-unverified') console.warn(`[authn] bootstrapAdmins: ${email} has an account with an unverified email, so it was not promoted (someone else may have registered it). Promote it on purpose with \`nuxt task run auth:grant-admin --payload '{"email":"${email}"}'\`, or delete that account.`)
        else if (outcome === 'created') console.info(`[authn] bootstrapAdmins: ${email} did not exist: created. ${resetLink === 'requested' ? 'A password-reset link was requested.' : 'No link was sent because BETTER_AUTH_URL is not set: they set a password with "Forgot password" on the sign-in page.'}`)
        else console.info(`[authn] bootstrapAdmins: ${email} ${outcome === 'promoted' ? 'is now an admin' : outcome}`)
      }
    })
    .catch(error => console.error('[authn] bootstrapAdmins failed', error))
})
