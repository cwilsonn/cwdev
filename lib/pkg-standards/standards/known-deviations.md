# Known deviations

Places where the code does not (yet) follow the standards. They are not exceptions to the rules: each is a to-do. Remove an entry when it is fixed.

- **Table names**: `server/db/schema` in the layers uses singular names (`role`, `permission`, `user`, `session`), the template app's own tables are plural (`projects`, `tasks`). Pick singular and migrate the template, or document plural for app tables.
- **Typecheck is broken in the template app**: `nuxt typecheck` prints `tsc` usage; use `pnpm exec vue-tsc --noEmit -p .nuxt/tsconfig.app.json`. About 12 existing errors (zod / `USelectMenu` literal types, `useRouteListOptions` generics, `AppTable`/`AppFormModal` typings, `FormTaskEdit` priority, `server/utils/entities.ts`).
- **List pages log a hydration mismatch** in the server profile (`/projects`, `/tasks`); tracked in mdpm.
- **`tsc` for the authz and authn layers covers only `src/` and `tests/`**; `app/` and `server/` need `nuxt prepare` for types. In the template's `vue-tsc` run, server files that import `#cw/db-schema` (the layers' `roles.ts` / `auth.ts`, `entities.ts`, `seedAccess.ts`) do not resolve it.
- **`shell-playbook` (mdpm doc)** still describes the retired toolbar and two confirm components.
- **`/tasks` has no "New task" action** although the listing recipe allows one: a task cannot be created without a project, so creation lives on the project's task list.
