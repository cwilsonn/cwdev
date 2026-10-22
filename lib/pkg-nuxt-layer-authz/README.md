# @cw/pkg-nuxt-layer-authz

Nuxt layer: role-based access control and the permission resolver the app shell consumes. Server profile only; it needs `@cw/pkg-nuxt-layer-db` (its tables) and, for a signed-in user, an authn layer.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cw/pkg-nuxt-app-ui', '@cw/pkg-nuxt-layer-db', '@cw/pkg-nuxt-layer-authz'] })
```

- **Model** (`@cw/pkg-nuxt-layer-authz/rbac`, framework-free, tested): a role has many permissions, a permission is a `(domain, operation)` tuple, a user carries one role name. `SUPERADMIN_ROLE` (`admin`) bypasses every check. Domains are data: `SYSTEM_DOMAINS` (`users`, `roles`) are only the ones cw layers guard (the `Domain` type gives autocomplete, any string is accepted); apps use their own strings.
- **Tables** `role` and `permission` (camelCase columns) live in `server/db/schema/rbac.ts`; the db layer collects them, so run `pnpm db:generate` in the app.
- **Session contract**: the authn layer sets `event.context.auth = { user: { id, role } }` on a signed-in request. Authz only reads it (`requireSessionUser`, `requireRoleName`, `requirePermission` in `server/utils/guards.ts`); any other identity source can fill the same shape.
- **Server**: `await requirePermission(event, 'users', 'view')` answers 401 with no session, 403 without the permission (the decision itself is `decideAccess` in `rbac.ts`, tested). `GET /api/me/permissions` returns the current user's own slice (`{ role, isSuperadmin, permissions }`); the roles matrix never reaches the browser.
- **Client**: `usePermissions()` gives `can(domain, operation)`, `role` (null when signed out), `isSuperadmin`, `permissions`; `refreshPermissions()` after a role change. The plugin also re-reads them on the `auth:changed` hook an authn layer raises when the user signs in or out in place. A 401 means signed out; any other failure is logged and retried by the browser instead of being treated as signed out.
- **Shell**: the plugin registers `$shellPermissions`, which `useShellPermissions()` in `@cw/pkg-nuxt-app-ui` consults on every check, independent of `extends` and plugin order. A nav item, action or tab with `permission: { domain, operation }` is shown only when granted (`hasPermission`); a permission that is not such a pair (a bare string) is denied; no permission means visible to all. **An app must not define its own `useShellPermissions`**: the app wins over layers and would silence this resolver; to change the rule, register another `$shellPermissions` plugin.
