# Architecture

## Package kinds
Use the lightest kind that fits: **TS lib** (framework-free) → **TS web lib** (Vue-aware, no Nuxt) → **Nuxt layer** (thin wrapper). Logic lives in the lowest kind that can hold it; a layer holds only what needs Nuxt (plugin, auto-imports, routes). Pure logic is tested with `node:test` + `tsx`, no framework.
A package that bundles several concerns uses `modules/<name>/` sub-layers; a small single-concern package stays flat. See Modules.

## Modules
The convention of mdpm and Satsuma, for apps and for packages that bundle concerns. Each module is a Nuxt layer in `modules/<name>/`, listed in `extends`.
- **`modules/_core`** holds what is needed across the whole app and is not specific to one domain: the layout, sidebar and page chrome, shared dialogs, the command palette, cross-cutting composables, utils and types. The underscore sorts it first in the directory and tells a developer where such code goes. It is the first `extends` entry, so the modules after it can override it.
- **Every other module is one domain or concern** (`project`, `task`, `database`, `dialogs`), named for it, with its own `components`, `composables`, `pages`, `utils` and `types`. `_core` never imports from a sibling module; a module may use `_core`, and another module only through its public names.
- A small single-concern package stays flat.

## Dependencies
- Versions come from the named catalogs in `pnpm-workspace.yaml` (`catalog:nuxt`, `data`, `tooling`, `testing`, `vue`). Add a version there when a second package needs it.
- Vue, Nuxt, `@nuxt/ui` and other framework runtimes are **peerDependencies** with ranges wide enough for the oldest consumer (Nuxt ≥4.4, `@nuxt/ui` ≥4.6), never regular dependencies, so a `link:` consumer supplies one instance. Peer ranges are written by hand.
- Packages depend on each other with `workspace:*`.
- Every package declares an explicit `files` field and checks `pnpm pack --dry-run` before release. Never put `/app/` or `/lib/` in the workspace `.gitignore` (it removes `app/` from layer tarballs); ignore build output in each package's own `.gitignore`.

## Layers
- **Registered, not shadowed.** A layer that supplies behaviour the UI consumes registers it (Nuxt plugin `provide`), and the consumer looks it up at call time. Do not rely on "same-named composable in an earlier `extends` entry wins", and never define a same-named composable in an app.
- **Optional layers** (authn, authz, storage) are server-profile only; the dashboard works without them.
- Layers import each other's code only through public names; **no package imports another package's tables**; cross-layer references are plain columns (no foreign keys across layers). Tables live in `server/db/schema/` of the owning layer and the db layer collects them (`#cw/db-schema`); camelCase columns; generate migrations with `pnpm db:generate`.

## Data and profiles
- Pages call entity composables (`useProjects`, `useTasks`) only. The adapter (Dexie `local` profile, REST `server` profile) is chosen by `NUXT_PUBLIC_DATA_MODE`; same pages, different adapter. IndexedDB does not exist on the server, so local-profile routes render client-side only (`routeRules ssr:false`) and `server/**` is ignored.
- The list contract (`ListOptions`/`ListResponse`) is the one query shape across adapters and routes.
- Entity REST routes are built with `defineEntity`; `authorize` and `scope` guard all five handlers.

## Auth
- Session contract: the authn layer sets `event.context.auth = { user: { id, role } }`; authz only reads it. 401 with no session, 403 without the permission.
- RBAC is data-driven `(entity, action)`, written `entity:action`; the superadmin role bypasses; the pure model (`rbac.ts`) is shared by client, server and seeds so they cannot drift; the browser receives only its own slice (`/api/me/permissions`).
- Roles are data. `authz.initialRoles` seeds an empty `role` table on first boot and is never read again: a role added to the config later does nothing, so new roles are created where the data lives (admin UI, migration).
- The first admin comes from the server's operator, never from the application: `authn.bootstrapAdmins` (config, acts only while no admin exists, promotes only a verified email) or the `auth:grant-admin` dev task. Never promote by matching an email at sign-up.
- Invariants the authn layer (P3.1) keeps, carried over from the template it is extracted from: camelCase auth columns, password reset at `/request-password-reset`, email provider auto-selected Resend → SMTP → console, the Origin-header CSRF behaviour.

## Rendering
The same code runs SSR (default) or SPA (`NUXT_SSR=false`). Anything fetched on the server must also be fetched in the browser when SSR did not provide it.
