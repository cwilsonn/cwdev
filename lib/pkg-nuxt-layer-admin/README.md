# @cwdev/pkg-nuxt-layer-admin

Nuxt layer: the admin UI for accounts and roles. Pages under `/admin`, their API under `/api/admin`. Server profile only; it composes the public server utils of `@cwdev/pkg-nuxt-layer-authn` (accounts) and `@cwdev/pkg-nuxt-layer-authz` (roles) and never touches their tables.

```ts
// nuxt.config.ts: after the layers it builds on
export default defineNuxtConfig({
  extends: ['@cwdev/pkg-nuxt-app-ui', '@cwdev/pkg-nuxt-layer-db', '@cwdev/pkg-nuxt-layer-authn', '@cwdev/pkg-nuxt-layer-authz', '@cwdev/pkg-nuxt-layer-admin'],
})
```

## Pages

Both follow the listing recipe of `@cwdev/pkg-nuxt-app-ui` (row click opens the detail pane, `?user=<id>` / `?role=<id>`, `?new=1`; Open goes to the record's own page).

- **`/admin/users`** (`users:view`): paged, sorted, searchable list (name, email) with a role filter, all in the URL. The pane changes the role and offers Ban/Unban and Delete; **New user** (`users:create`) creates an account and emails its owner a link to set a password (nobody types a password for someone else). `/admin/users/:id` is the account's page: details, the role as an always-editable form, and a danger zone.
- **`/admin/roles`** (`roles:view`): roles with their permission count and holders. The pane and `/admin/roles/:id` edit the description and permissions: one row per entity, a checkbox per action (the standard four plus the entity's custom actions from `authz.actions`). A permission a role holds that the catalog does not declare is shown in the warning colour: it can be kept or removed, not granted anew. Names never change (users hold a role by name).
- The sidebar gets an **Admin** group (Users, Roles) from this layer's `app.config`, after the app's own items (Nuxt appends layer arrays). Each item is gated by its permission.

## Who may do what

Enforced by the server; the UI only disables what it knows would be refused.

| Action | Needs |
| --- | --- |
| List / open users | `users:view` |
| Create a user | `users:create` (`admin` as its role: the admin) |
| Change a role, ban, unban | `users:edit` |
| Delete a user | `users:delete` |
| Anything that grants or takes away `admin`, or acts on an admin | the admin (superadmin) |
| List / open roles | `roles:view` |
| Create, edit or delete a role | the admin: a role editor could otherwise grant itself anything |

Always refused: acting on your own account here (no self-demotion, self-ban or self-deletion); demoting, banning or deleting the last active admin (checked under a lock on the admin rows, so two admins demoting each other cannot both succeed); deleting `admin` or `user`, or a role still held (give its users another role first); editing the `admin` role's permissions (it has all of them); a permission string that is not `entity:action` or not in the declared catalog.

## API

`GET /api/admin/users` (list contract query string), `POST /api/admin/users`, `GET|DELETE /api/admin/users/:id`, `PUT /api/admin/users/:id/role` `{ role }`, `PUT /api/admin/users/:id/ban` `{ banned, reason? }`, `GET /api/admin/assignable-roles` (names the caller may assign), `GET|POST /api/admin/roles`, `GET|PATCH|DELETE /api/admin/roles/:id` (`{ description?, permissions?: string[] }`), `GET /api/admin/permissions` (the catalog the editor shows).

## Known gaps

- better-auth's own admin endpoints (`/api/auth/admin/*`, e.g. `set-role`, `ban-user`, `remove-user`) stay reachable for the superadmin and do not apply the last-admin and self rules above. Only the superadmin can call them.
- Roles are checked on each request, so a role change applies at once; a deleted role is refused only while held, and assigning checks that the role exists, but the two are not one transaction (a role deleted in between leaves its new holder with no permissions until reassigned).
- Hand-checked through the API and server-rendered pages; no browser or Playwright run yet (P4.5).
