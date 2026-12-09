# cw-template-nuxt-app

Template app composing the `@cwdev/pkg-*` packages (local-first and server profiles, SSR and SPA builds, kitchen-sink demo).
Plan: mdpm project `cw-nuxt-template`, doc `plan-cw-package-split`, tasks P4.1/P4.2.

## Profiles

| | `pnpm dev` (local, default) | `pnpm dev:server` |
|---|---|---|
| data | browser database (Dexie), no server | REST routes on PGlite (default) or Postgres (`DATABASE_URL`) |
| sign-in | none | **every page requires it** (`requireGlobalAuth`), `/auth/**` excepted (`@cwdev/pkg-nuxt-layer-authn`) |
| access | everything allowed | roles and permissions (`@cwdev/pkg-nuxt-layer-authz`); entity routes answer 401/403 |

`NUXT_SSR=false` (`pnpm dev:spa`, `pnpm generate`) runs the same code as an SPA.

## Server profile

Copy `.env.example` to `.env` (it also runs without one: dev logs a base-URL warning). Set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in production. Password-reset emails go through Resend, SMTP or, in development only, the console (see `@cwdev/pkg-nuxt-layer-authn`).

### Dev URL and pages

`pnpm dev` / `pnpm dev:server` serve **http://localhost:3710**. Sign-in family: `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`; your account: `/profile` (also in the sidebar user menu). The API is `/api/auth/*`.

To use a hostname instead, e.g. `cw-template.local`: add `127.0.0.1 cw-template.local` (and `::1 cw-template.local`) to `/etc/hosts`, open `http://cw-template.local:3710`, and set `BETTER_AUTH_URL=http://cw-template.local:3710` in `.env` (better-auth rejects mutations from an origin it does not trust). Vite accepts hosts ending in `.local` or `.test`.

### Demo mode and trying the access rules

`runtimeConfig.public.demo` (on outside production; `NUXT_PUBLIC_DEMO=true` to force it) seeds the demo data and three accounts, and lists them on the sign-in page with a one-click button each. Their password is in `shared/demoAccounts.ts`.

| account | role | can |
|---|---|---|
| `admin@example.com` | `admin` | everything (superadmin) |
| `user@example.com` | `user` | view, create and edit projects and tasks; no delete |
| `viewer@example.com` | `viewer` | view only |

To exercise authz by hand: sign in as each account (user menu, Sign out, then pick another; the switch is in place, no reload) and look at the nav, the New / Edit / Delete actions on `/projects` and `/tasks`, and **`/kitchen/access`**, which lists for each domain and operation what the browser's resolver says and what the API answers to a probe that changes nothing (a create or edit with an empty body is 403 when denied, 422 when allowed; a delete of a missing id is 403 / 404). A mismatch is flagged, and it updates itself when the user changes (also from another tab). **`/kitchen/restricted`** needs `users:view` (admin only): other roles get a 403 page and no nav entry. Sign-in state is shared across browser tabs: sign out in one and the other goes to sign-in. **`/admin/users`** and **`/admin/roles`** (`@cwdev/pkg-nuxt-layer-admin`, admin only with the demo roles) manage accounts and roles: create, change role, ban, delete; edit a role's permissions, which a signed-in tab of that role picks up when it comes back to the front. The entities and custom actions the role editor offers are declared once in `shared/permissions.ts` (`customActions`), which feeds the types and `runtimeConfig.authz.actions`. Initial roles and their permissions are defined in `runtimeConfig.authz.initialRoles` in `nuxt.config.ts` and seeded by the authz layer in every environment, on first boot only (an existing database keeps its roles, so changing the config needs a fresh `.data/pglite`); demo data and accounts only in demo mode. The first admin of a deployment with no demo accounts comes from `NUXT_AUTHN_BOOTSTRAP_ADMINS=you@example.com` (see the authn README, "First admin"); locally `nuxt task run auth:grant-admin --payload '{"email":"you@example.com"}'` does it.

Sign-in options (`runtimeConfig.public.auth` in `nuxt.config.ts`): here `requireGlobalAuth: true, signUp: true`; see the authn README for the rest.

Tables: `pnpm db:generate` after changing a layer or `server/db/schema`; migrations apply at startup in development (`CW_DB_MIGRATE`).

## Type check

`pnpm typecheck` runs `nuxt prepare` and `vue-tsc -b` for the server profile (app, server, shared and Node-side projects; `tsconfig.json` lists them) and then for the local profile (`tsconfig.local.json`: no server project, since Nitro's code is ignored there). It exits non-zero on any error and also covers the `app/` and `server/` code of the layers it extends (`@cwdev/pkg-nuxt-app-ui`, db, authn, authz), which have no project of their own. It regenerates `.nuxt`, so a running dev server will refresh; expect it to settle after a few seconds.
