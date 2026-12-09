import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin, haveIBeenPwned } from 'better-auth/plugins'
import { account, session, user, verification } from '#cw/db-schema'
import { resolveAuthConfig } from '../../src/config'
import { DEFAULT_ROLE, SUPERADMIN_ROLE } from '../../src/roles'

// Set per environment. TRUSTED_ORIGINS is a comma-separated allow-list for the Origin check (CSRF):
// BETTER_AUTH_URL is always trusted, anything else must be listed.
const trustedOrigins = [...new Set([
  ...(process.env.TRUSTED_ORIGINS?.split(',').map(o => o.trim()) ?? []),
  process.env.BETTER_AUTH_URL || '',
].filter(Boolean))]

const config = resolveAuthConfig(useRuntimeConfig().public.auth)

/**
 * The better-auth instance (auto-imported in server code). Email and password; `admin()` adds the `role`
 * column that authz reads; the role names are set explicitly (`src/roles.ts`, tested against authz's model)
 * instead of relying on the plugin's defaults. Social providers go under `socialProviders`.
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    // Enforced here, not only by hiding the page: the endpoint itself rejects sign-up when it is off.
    disableSignUp: !config.signUp,
    minPasswordLength: config.passwordPolicy.minLength,
    maxPasswordLength: config.passwordPolicy.maxLength,
    // A reset proves the old password may be known to someone else: end every session that used it.
    revokeSessionsOnPasswordReset: true,
    // `url` carries the token and redirects to the page passed as `redirectTo` (/auth/reset-password).
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your password',
        text: `Reset your password using the link below:\n\n${url}\n\nIf you didn't request this, you can safely ignore this email.`,
      })
    },
  },
  plugins: [
    admin({ defaultRole: DEFAULT_ROLE, adminRoles: [SUPERADMIN_ROLE] }),
    // Hooks password hashing, so code that calls `ctx.password.hash` outside a request (a seed, a CLI task)
    // throws: hash with `hashPassword` from 'better-auth/crypto' there.
    ...(config.passwordPolicy.breachCheck ? [haveIBeenPwned()] : []),
  ],
})
