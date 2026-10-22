# @cw/pkg-nuxt-layer-authn

Nuxt layer: authentication with [better-auth](https://www.better-auth.com) (email and password), session handling, the sign-in family of pages and email delivery for password reset. Server profile only: it needs `@cw/pkg-nuxt-layer-db` (its tables) and the shell (`@cw/pkg-nuxt-app-ui`, for the layout and the profile page). The shell and the local profile work without it.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cw/pkg-nuxt-app-ui', '@cw/pkg-nuxt-layer-db', '@cw/pkg-nuxt-layer-authn', '@cw/pkg-nuxt-layer-authz'] })
```

The app installs `better-auth` (and `zod`); `resend` / `nodemailer` only for the provider it uses. Run `pnpm db:generate` after adding the layer: it contributes `user`, `session`, `account` and `verification` (`server/db/schema/auth.ts`).

## Contract with authz

A server middleware sets `event.context.auth = { user: { id, role } }` for a signed-in request and `null` otherwise. `@cw/pkg-nuxt-layer-authz` only reads it, so the two layers do not import each other; any other identity source can fill the same shape. The `admin()` plugin supplies the `role` column and is configured with the role names in `src/roles.ts` (`user`, `admin`), which a test keeps equal to authz's `DEFAULT_ROLE` / `SUPERADMIN_ROLE`.

## Pages and route access

`/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password` (layout `auth`: the shell's brand over a flat panel; secondary actions are block-level lines under the submit button) and `/profile` (name and password; Save and Reset enabled only when something changed).

A global route middleware decides who may open a page, from `definePageMeta({ auth })`:

| `auth` | meaning |
|---|---|
| `'required'` | signed in only; a visitor goes to `/auth/login?redirect=<path>` and comes back after sign-in |
| `'guest'` | signed out only; a signed-in user goes to `/` (the default for `/auth/**`) |
| `'public'` | everyone |

**The default for a page that says nothing is `required`** (`runtimeConfig.public.auth.defaultAccess`, set `'public'` to flip it). The `redirect` parameter is validated as a same-origin path (`src/access.ts`, tested). Both rules are pure functions in `src/access.ts`.

The session is read once per load by a plugin (on the server for SSR, in the browser for SPA / `ssr: false`), into `useState`, so the first render knows the user. Only user fields enter the payload, never the session token. `useAuth()` gives `user`, `isAuthenticated`, `signOut()`, `refresh()`.

**Signing in or out is a full page load** (`navigateTo(..., { external: true })`): permissions (authz) and cached queries belong to the previous user, and one reload resets them all without the layers knowing about each other. `useAuthClient()` is the plain better-auth client, for actions only; do not use its reactive `useSession()` (a module-level store shared by every request on the server).

`AuthUserMenu` (avatar, Profile, Sign out) is registered as `$authUserMenu`. The template puts it in the sidebar footer when present; an app that builds without this layer finds nothing and renders nothing.

## Invariants (carried over from the template this was extracted from)

- Auth table **columns are camelCase** (`emailVerified`, `createdAt`), not the better-auth CLI's snake_case. Keep that if you regenerate or add a plugin.
- **Password reset** uses `requestPasswordReset` (`/request-password-reset`); the legacy `/forget-password` route 404s. The emailed link is `/api/auth/reset-password/:token`, which redirects to `/auth/reset-password?token=…`. The request answers the same whether or not the address has an account.
- **CSRF**: better-auth rejects mutations without a trusted `Origin` header (403). Browsers send it; `curl` needs `-H "Origin: $BETTER_AUTH_URL"`. `BETTER_AUTH_URL` is always trusted, `TRUSTED_ORIGINS` (comma-separated) adds more.
- **Email** (`server/utils/email.ts`, choice in `src/email.ts`) picks Resend (`RESEND_API_KEY`), then SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`), then a console stub; `EMAIL_FROM` is the sender. The stub prints the whole message, token included, so it is **development only**: in production with no provider, sending throws. Providers are imported on first use.
- Environment: `BETTER_AUTH_SECRET` (required in production), `BETTER_AUTH_URL`, `TRUSTED_ORIGINS`. See the template's `.env.example`.

Open sign-up is on (anyone can register and gets the default role). Disabling it, avatars (needs storage, P3.3) and user administration (P4.3) are not here.

Tested: access policy and redirect safety, email provider order, role-name equality with authz (`pnpm test`, node:test). Verified by hand against the template app (curl and Chrome), not by automated tests: sign-up/in/out, session cookie, 401/403/200 by role, the full reset flow, SSR and SPA route protection, the production build.
