# @cwdev/pkg-nuxt-layer-authn

Nuxt layer: authentication with [better-auth](https://www.better-auth.com) (email and password), session handling, the sign-in family of pages and email delivery for password reset. Server profile only: it needs `@cwdev/pkg-nuxt-layer-db` (its tables) and the dashboard (`@cwdev/pkg-nuxt-app-ui`, for the layout and the profile page). The dashboard and the local profile work without it.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cwdev/pkg-nuxt-app-ui', '@cwdev/pkg-nuxt-layer-db', '@cwdev/pkg-nuxt-layer-authn', '@cwdev/pkg-nuxt-layer-authz'] })
```

The app installs `better-auth` (and `zod`); `resend` / `nodemailer` only for the provider it uses. Run `pnpm db:generate` after adding the layer: it contributes `user`, `session`, `account` and `verification` (`server/db/schema/auth.ts`).

## Contract with authz

A server middleware sets `event.context.auth = { user: { id, role } }` for a signed-in request and `null` otherwise. `@cwdev/pkg-nuxt-layer-authz` only reads it, so the two layers do not import each other; any other identity source can fill the same shape. The `admin()` plugin supplies the `role` column and is configured with the role names in `src/roles.ts` (`user`, `admin`), which a test keeps equal to authz's `DEFAULT_ROLE` / `SUPERADMIN_ROLE`.

## Configuration

In the app's `nuxt.config.ts` (`runtimeConfig.public.auth`; each can be overridden per environment, e.g. `NUXT_PUBLIC_AUTH_SIGN_UP=true`). The values are public because the guard runs in the browser too. Defaults are conservative:

| option | default | meaning |
|---|---|---|
| `signUp` | `false` | visitors may create an account. Off: `/auth/register` redirects to sign-in, the link is hidden, and better-auth's sign-up endpoint answers 400 (`EMAIL_PASSWORD_SIGN_UP_DISABLED`). Seeds create accounts through the internal adapter, so they work either way |
| `requireGlobalAuth` | `false` | every page needs a signed-in user unless it says `auth: false` or matches `publicRoutes` |
| `publicRoutes` | `[]` | with `requireGlobalAuth`: paths that stay open, `/about` (exact) or `/docs/**` (`/docs` and below, not `/documents`) |
| `homePath` | `'/'` | where a user lands after signing in when no `?redirect=` says otherwise |
| `passwordPolicy` | `{ minLength: 15, maxLength: 128, breachCheck: true }` | see Password policy below; `minLength` below 8 and `maxLength` below 64 are ignored |
| `routes` | `{ login: '/auth/login', register: '/auth/register', forgotPassword: '/auth/forgot-password', resetPassword: '/auth/reset-password', profile: '/profile' }` | where the pages live: links, redirects, the guard and sign-out all use these. `profile: false` = no profile at all (no page, no menu link). **Build time** |
| `pages` | all `true` | which built-in pages the layer registers at those paths; `false` = the layer adds none there and you bring your own. **Build time** |

```ts
export default defineNuxtConfig({
  runtimeConfig: { public: { auth: { requireGlobalAuth: true, publicRoutes: ['/about'], signUp: true, routes: { login: '/signin' } } } },
})
```

`routes` and `pages` decide which routes exist, so they are read when the app is built (a Nuxt module registers the pages): set them in `nuxt.config.ts`, never through an environment variable at runtime, or links and pages would drift apart. Name only the ones you change; the rest keep their defaults.

## Pages, route access and redirects

Pages (default paths; see `routes`): `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password` (layout `auth`: the app's brand over a flat panel; secondary actions are block-level lines under the submit button) and `/profile` (name and password; Save and Reset enabled only when something changed). The built-in pages live in `app/views/` and are registered by a module (`modules/pages.ts`) at the configured paths. The API is better-auth's `/api/auth/*`; its origin is `BETTER_AUTH_URL`.

A global route middleware decides who may open a page, from one meta key, `definePageMeta({ auth })`:

| `auth` | meaning |
|---|---|
| `true` | signed in only; a visitor goes to `/auth/login?redirect=<path>` and comes back after signing in |
| `false` | everyone |
| `'guest'` | signed-out visitors only; a signed-in user is sent on (the default under `/auth/`, except `/auth/reset-password`, which is open so an emailed link works while signed in) |
| unset | `requireGlobalAuth` / `publicRoutes` decide; with the default config the page is open |

`/profile` declares `auth: true`. Gating a page by *permission* (not just sign-in) is authz's job, not this layer's.

**Redirects.** After sign-in or sign-up the user goes to `?redirect=` when it is a same-origin path, else `homePath`. A redirect to an auth page, an absolute URL, `//host` or a path with control characters is ignored (so `?redirect=/auth/login` cannot loop). A signed-in user opening a guest page is sent to `?redirect=` or `homePath`. The value is carried from sign-in to register, forgot-password and back. Rules in `src/access.ts` (pure, tested).

## Session and signing in or out in place

The session is read once per load by a plugin (on the server for SSR, in the browser for SPA / `ssr: false`) into `useState`, so the first render knows the user. Only user fields enter the payload, never the session token.

`useAuth()` gives `user`, `isAuthenticated`, `signIn(email, password, redirect?)`, `signUp(name, email, password, redirect?)`, `signOut()` (each resolves `{ error }` with a message to show, or null) and `refresh()`. They change the user **in place, without a page load**: the session is re-read, Nuxt's `useFetch`/`useAsyncData` data is cleared, and the runtime hook **`auth:changed`** (no payload) is called and awaited before the next page renders. Anything that belongs to the previous user subscribes to it: the authz layer re-reads permissions, and the app clears its query cache (declare the hook the same way, see `RuntimeNuxtHooks` in `app/composables/useAuth.ts`). On sign-out the app navigates to sign-in first and clears afterwards, so a mounted list does not refetch into 401s.

**Other tabs** of the same browser follow (`plugins/auth-sync.client.ts`): the acting tab announces the change on a `BroadcastChannel`, and every other tab re-reads the session, clears its data, calls `auth:changed` and re-runs the route guard on the page it shows. A tab left on a protected page after a sign-out goes to sign-in with that page as `?redirect=`; a tab on the sign-in page after a sign-in goes on to its `?redirect=` or `homePath`. A tab that returns to the foreground (at most every 10 s) re-reads the session and reacts only if the user or their role changed, which also covers an expired session, a sign-out on another device and a role change by an admin. Browsers without `BroadcastChannel` fall back to the foreground check.

`useAuthClient()` is the plain better-auth client, for actions only; do not use its reactive `useSession()` (a module-level store shared by every request on the server).

## Your own UI

Everything the layer renders can be replaced; the layer's behaviour (session, guard, redirects, sync) stays.

| to change | do |
|---|---|
| where a page lives | `routes: { login: '/signin' }` (build time) |
| a page's look | `pages: { profile: false }`, then add your own page at that path (`routes.profile`) with `definePageMeta({ auth: true })`; read the user from `useAuth().user`, update it with the better-auth client (`useAuthClient().updateUser(...)`) and call `useAuth().refresh()` |
| no profile at all | `routes: { profile: false }`: no page and no Profile entry in the user menu |
| the forms of a custom sign-in page | `useAuth().signIn(email, password, redirect?)` / `signUp(...)` / `signOut()` (each resolves `{ error }` with a message to show), `useAuthSchemas()` (zod schemas with the configured password length), `useAuthConfig()` (options and `routes`), `carryRedirect()` from `@cwdev/pkg-nuxt-layer-authn/access` |
| the user menu in the sidebar | pass your own `#sidebar-footer` to the dashboard layout (it replaces the registered menu), or `routes.profile` / `pages` to change its entries |
| extra content on the sign-in page | register a component as `$authLoginExtra` from a plugin (prop `signIn(email, password)`); the template shows demo accounts this way |
| who may open a page | `definePageMeta({ auth })`, `requireGlobalAuth`, `publicRoutes` |

Extension points the layer provides: `$authUserMenu` (a component, props `collapsed`: avatar, Profile, Sign out), which the dashboard layout of `@cwdev/pkg-nuxt-app-ui` renders in the sidebar footer when present, so an app that builds without this layer simply has none; and `$authLoginExtra` as above.

## Managing accounts

Server utils for a user-management UI (`server/utils/managedUsers.ts`; `@cwdev/pkg-nuxt-layer-admin` is the one this workspace ships). Only this layer touches the `user` table; other layers call these. They do not check the caller's permission (the route does) but they do enforce the account rules of `src/userRules.ts` (tested, exported as `@cwdev/pkg-nuxt-layer-authn/userRules`), which depend on who acts:

- `listManagedUsers(queryString)`: a page on the list contract (`keyword` searches name and email; name, email, role, banned, emailVerified, createdAt filter and sort; unknown field: 400). `findManagedUser(id)`, `countUsersWithRole(name)`. A `ManagedUser` never carries a password or session.
- `setManagedUserRole(actor, id, role, roleExists)`, `banManagedUser(actor, id, reason?)` (ends the account's sessions; better-auth refuses it a new one), `unbanManagedUser`, `deleteManagedUser` (sessions and sign-in accounts cascade), `createManagedUser(actor, { email, name?, role }, roleExists)`. `roleExists` comes from the authz layer, which owns roles.
- Rules: granting or taking away `admin`, and acting on an admin, need the actor to be the superadmin; nobody acts on their own account through these; the last active admin cannot be demoted, banned or deleted. The last-admin check runs in a transaction that locks the admin rows first, so two admins demoting each other cannot both succeed.
- `createAccount({ email, name?, role })` is what both `createManagedUser` and the first-admin `grantAdmin` use: the email is marked verified, the password is random and unknown, and a reset link is emailed (needs `BETTER_AUTH_URL`, else `resetLink: 'no-base-url'` and the owner uses "Forgot password").

## Invariants (carried over from the template this was extracted from)

- **Password policy** follows NIST SP 800-63B for a password used on its own (this layer has no MFA): at least 15 characters, at most 128 (anything up to 64 is always accepted, nothing is truncated), **no composition rules** (no uppercase/digit/symbol requirement) and **no forced rotation**. Paste and password managers work, every password field has a show/hide toggle (`AuthPasswordInput`), and the sign-up, reset and change forms say the minimum. The rules are enforced by the server (better-auth `minPasswordLength` / `maxPasswordLength`), not only by the forms; the sign-in field accepts any length so an older password still works.
  - **Breach check** (`breachCheck`, on by default): a password found in the Have I Been Pwned corpus is refused at sign-up, change, reset and the admin set-password endpoints (better-auth's `haveIBeenPwned` plugin; only the first five characters of the SHA-1 hash leave the server). It **fails closed**: when the service is unreachable those endpoints answer 500, so a reset is impossible during an outage. Switch it off for an air-gapped deployment. At startup the server logs a warning (every environment) when `minLength` is below 15, when `breachCheck` is off, or when a value was ignored (`passwordPolicyWarnings`). The plugin hooks password hashing, so code outside a request (a seed, a CLI task) must hash with `hashPassword` from `better-auth/crypto`, never `ctx.password.hash`, which throws there.
  - A password reset ends every session of that user (`revokeSessionsOnPasswordReset`).
  - Failed sign-ins are rate limited by better-auth, in production only and in memory per instance: put a shared store behind it (`rateLimit.storage`) when you run more than one instance.
- Auth table **columns are camelCase** (`emailVerified`, `createdAt`), not the better-auth CLI's snake_case. Keep that if you regenerate or add a plugin.
- **Password reset** uses `requestPasswordReset` (`/request-password-reset`); the legacy `/forget-password` route 404s. The emailed link is `/api/auth/reset-password/:token`, which redirects to `/auth/reset-password?token=…`. The request answers the same whether or not the address has an account.
- **CSRF**: better-auth rejects mutations without a trusted `Origin` header (403). Browsers send it; `curl` needs `-H "Origin: $BETTER_AUTH_URL"`. `BETTER_AUTH_URL` is always trusted, `TRUSTED_ORIGINS` (comma-separated) adds more.
- **Email** (`server/utils/email.ts`, choice in `src/email.ts`) picks Resend (`RESEND_API_KEY`), then SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`), then a console stub; `EMAIL_FROM` is the sender. The stub prints the whole message, token included, so it is **development only**: in production with no provider, sending throws. Providers are imported on first use.
- Environment: `BETTER_AUTH_SECRET` (required in production), `BETTER_AUTH_URL`, `TRUSTED_ORIGINS`. See the template's `.env.example`.

- **First admin.** Nobody can promote the first admin from inside the application, so whoever runs the server does it, two ways that end in the same `grantAdmin(email)`:
  - **Config, any environment**: `runtimeConfig.authn.bootstrapAdmins` (private; an email or several separated by commas; on a host `NUXT_AUTHN_BOOTSTRAP_ADMINS=you@example.com`). At startup, **only while no admin exists** (so leaving it set is harmless and cannot add a second admin later), each address is made an admin: an existing account only if its email is **verified** (on open sign-up someone else may have registered that address first; such an account is skipped with a warning), otherwise the account is created with a random password nobody knows and its owner is emailed a reset link to set their own. The link needs `BETTER_AUTH_URL` (without a base URL better-auth cannot build an absolute link outside a request, so none is sent and the owner uses "Forgot password" on the sign-in page) and an email provider (the console stub prints it in development; production with none logs an error, and "Forgot password" works once email does).
  - **Task, development**: `nuxt task run auth:grant-admin --payload '{"email":"you@example.com"}'` against the running dev server promotes an existing account (verified or not: whoever runs it is the operator); `--payload.create=true` (and optionally `--payload.name`) makes the account first. Nitro serves tasks to the CLI from the dev server only, so a deployed server uses the config key.
  - Code that creates a user outside a request must hash with `hashPassword` from `better-auth/crypto`, not `ctx.password.hash` (see the breach check above).

Not here: avatars (needs storage, P3.3), user administration (P4.3), email verification, social providers.

Tested (`pnpm test`, node:test): config resolution, access policy, route matching, redirect safety, form schemas, email provider order, role-name equality with authz, and the auth tables against better-auth's own table definitions. Verified by hand against the template app (curl and Chrome), not by automated tests: sign-up/in/out, 401/403/200 by role, the reset flow, in-place account switching, route protection, sign-up enforcement on the built output.
