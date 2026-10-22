# cw-template-nuxt-app

Template app composing the `@cw/*` packages (local-first and server profiles, SSR and SPA builds, kitchen-sink demo).
Plan: mdpm project `cw-nuxt-template`, doc `plan-cw-package-split`, tasks P4.1/P4.2.

## Profiles

| | `pnpm dev` (local, default) | `pnpm dev:server` |
|---|---|---|
| data | browser database (Dexie), no server | REST routes on PGlite (default) or Postgres (`DATABASE_URL`) |
| sign-in | none | **required for every page except `/auth/**`** (`@cw/pkg-nuxt-layer-authn`) |
| access | everything allowed | roles and permissions (`@cw/pkg-nuxt-layer-authz`); entity routes answer 401/403 |

`NUXT_SSR=false` (`pnpm dev:spa`, `pnpm generate`) runs the same code as an SPA.

## Server profile

Copy `.env.example` to `.env` (it also runs without one: dev logs a base-URL warning). Set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in production. Password-reset emails go through Resend, SMTP or, in development only, the console (see `@cw/pkg-nuxt-layer-authn`).

On a fresh dev database the server seeds the demo data and three accounts, one per role, with the password in `server/utils/seedAccess.ts`:

| account | role | can |
|---|---|---|
| `admin@example.com` | `admin` | everything (superadmin) |
| `user@example.com` | `user` | view, create, edit projects and tasks |
| `viewer@example.com` | `viewer` | view only |

The roles and their permissions are seeded in every environment; the demo data and the accounts are not seeded in production. There is no first-admin bootstrap yet (planned with the admin layer, P4.3).

Tables: `pnpm db:generate` after changing a layer or `server/db/schema`; migrations apply at startup in development (`CW_DB_MIGRATE`).
