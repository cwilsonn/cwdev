# Naming

Names say what a thing is and what it is for. Prefer a longer name that communicates over a short one that needs a comment.

## Packages and repos
- Directory `lib/pkg-<kind>-<name>` (npm name `@cwdev/pkg-<kind>-<name>`) or `app/<name>` (private, never published), all in the one `cwdev` repo.
- Prefixes: `pkg-ts-*` framework-free or browser TypeScript (`pkg-ts-core` pure, `pkg-ts-web` Vue-aware, `pkg-ts-local` Dexie, `pkg-ts-drizzle`), `pkg-nuxt-layer-*` headless Nuxt capability layers, `pkg-nuxt-app-ui` the UI layer, `pkg-standards` conventions and checker, `pkg-ci` commit gate, hooks and workflows.
- Sub-layers of a package live in `modules/<name>/` and are named for the concern (`data`, `dialogs`, `split`); `_core` is the foundation module (see `architecture.md`, Modules).

## Vue components
The file name is the component name, PascalCase, one component per file. Library components (in `@cwdev/pkg-nuxt-app-ui`) carry the `App` prefix; an app's own components do not.

**Name = [App] Kind Subject [Variant]**: what it *is* first, then what it is about, then how it differs.

- **Forms: `Form<Domain><Action>[<Modifier>]`.** `FormTaskEdit`, `FormProjectEdit`, `FormTaskFilter`.
  - `Domain` is the noun the form is about (Task, Project). `Action` is what submitting does (Edit, Create, Filter, Invite, Reset).
  - One form serves create **and** edit when the fields are the same: call it `…Edit` and pass `null` for a new record. Split into `FormTaskCreate` only when the fields differ.
  - `Modifier` is a presentation wrapper around the form, a separate component (`FormTaskEditModal` would be `FormTaskEdit` in a modal). The form itself stays presentation-free (a `bare` prop drops its own title row when a container supplies one). Edits open in the detail pane or inline, not in a modal, so there are none yet.
  - A library form with no domain is `AppForm<Modifier>`.
- **Tables: `Table<Domain>`** (`TableTask`): a domain table built on `AppTable`. Library: `AppTable`, `AppTableLoader`.
- **Badges: `Badge<Subject>`** (`BadgeStatus`). **Cards: `AppCard<Subject>`** (`AppCardStat`). **Dialogs: `AppDialog<Action>`** (`AppDialogConfirm`, `AppDialogConfirmOverlay`).
- The kind-first rule covers exactly these kinds: **Form, Table, Dialog, Card, Badge**. Other components keep descriptive names (`AppSection`, `AppPageBase`, `AppDetailPane`, `AppSplitView`, `AppEmptyState`, `AppSidebarFooter`, `AppColorModeToggle`): parent first, then the part (`AppSidebar` → `AppSidebarFooter`; `AppProperty` → `AppPropertyList`).
- A name never ends in a kind or role word: not `TaskEditor`, `StatusBadge`, `TaskFilterBuilder`, `ModalForm`.
- `.client.vue` / `.server.vue` suffix only when the component must run on one side (`PaletteData.client.vue`).
- Props are nouns or adjectives (`open`, `title`, `flush`), booleans read as a state, not a verb. Events: past tense for something that happened (`saved`, `deleted`), a bare verb for a request to the parent (`close`, `select`).
- `data-testid` is the kebab-case of the component or region it marks (`form-task-edit`, `detail-pane`, `stats`).

## Composables, plugins, utils
- `use<Subject><Thing>.ts`, exporting a function of exactly that name, one per file: `useTaskActions`, `useProjectTabs`, `useDetailSelection`, `usePermissions`. Entity composables are `use<Plural>` (`useProjects`, `useTasks`).
- Plugins: kebab-case, optional two-digit order prefix, `.client`/`.server` when side-specific: `00.vue-query.ts`, `permissions.ts`.
- Utilities that are not composables are `camelCase.ts` named for what they export (`filterFields.ts`).

## Routes, pages, URLs
- Pages follow Nuxt file routing; a record's full page is `/<plural>/:id` (a child: `/projects/:id/tasks/:taskId`).
- Query parameters: `?task=<id>` / `?project=<id>` is the open record, `?new=1` a new one; list state uses the list contract (`page`, `perPage`, `orderBy[field]`, `filter[field][]`, `keyword`).
- Nav labels are nouns; action labels are verbs (`New project`, `Delete`).

## Server and data
- Nitro routes: `server/api/<resource>/index.get.ts`, `[id].put.ts`, … (method suffix). Utilities in `server/utils/` are named for the capability (`guards.ts`, `roles.ts`).
- Drizzle schema: `server/db/schema/<name>.ts` in the layer that owns the tables; **columns are camelCase** (`roleId`, `createdAt`); no package imports another package's tables.
- Permissions are `(entity, action)`, written everywhere outside the database as the string `entity:action` (`projects:edit`): entities are plural nouns (`users`, `roles`), actions `view | create | edit | delete` plus custom ones (`projects:archive`, `tasks:link`), declared once in the app's `PermissionCatalog` so they are type-checked; the superadmin role is `admin`. Page meta is `permissions` (a string or list), nav items, actions and tabs take `permission`.
- App-wide names are domain-specific, not structural: `$permissions` / `usePermissions` / `AuthorizationRequirement`, `$authUserMenu`, `$commandPalette`, `useNavigation`; never `shell`, `core`, `common` or `base` as the subject of a contract.

## Git and tasks
- Conventional Commits `type(scope): subject`; scope is the package area (`core`, `data`, `app`). `!` after the type for a breaking change (a renamed public component is breaking).
- mdpm task refs follow the plan phases (`P3.2`, `P4.1`).
