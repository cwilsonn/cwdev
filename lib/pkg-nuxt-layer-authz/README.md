# @cw/pkg-nuxt-layer-authz

Nuxt layer: role-based access control and the permission resolver the app shell consumes. Server profile only; it needs `@cw/pkg-nuxt-layer-db` (its tables) and, for a signed-in user, an authn layer.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cw/pkg-nuxt-app-ui', '@cw/pkg-nuxt-layer-db', '@cw/pkg-nuxt-layer-authz'] })
```

- **Model** (`@cw/pkg-nuxt-layer-authz/rbac`, framework-free, tested): a role has many permissions, a permission is a `(domain, operation)` tuple, a user carries one role name. `SUPERADMIN_ROLE` (`admin`) bypasses every check. Domains are data: `SYSTEM_DOMAINS` (`users`, `roles`) are only the ones cw layers guard; apps use their own strings.
- **Tables** `role` and `permission` (camelCase columns) live in `server/db/schema/rbac.ts`; the db layer collects them, so run `pnpm db:generate` in the app.
- **Session contract**: the authn layer sets `event.context.auth = { user: { id, role } }` on a signed-in request. Authz only reads it (`requireSessionUser`, `requireRoleName`, `requirePermission`); any other identity source can fill the same shape.
- **Server**: `await requirePermission(event, 'users', 'view')` answers 401 with no session, 403 without the permission. `GET /api/me/permissions` returns the current user's own slice (`{ role, isSuperadmin, permissions }`); the roles matrix never reaches the browser.
- **Client**: `usePermissions()` gives `can(domain, operation)`, `role`, `isSuperadmin`; `refreshPermissions()` after sign-in/out or a role change.
- **Shell**: the plugin registers `$shellPermissions`, which `useShellPermissions()` in `@cw/pkg-nuxt-app-ui` prefers over its allow-all default, independent of `extends` order. A nav item, action or tab with `permission: { domain, operation }` is shown only when granted; a permission that is not such a pair (a bare string) is denied; no permission means visible to all. Signed out resolves to no permissions.
