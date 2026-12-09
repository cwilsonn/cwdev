# @cwdev/pkg-nuxt-app-ui

Nuxt layer with the dashboard frame shared by mdpm, Satsuma and the `@cwdev` template app, on `@nuxt/ui` v4.
Peers: `nuxt` 4, `@nuxt/ui` >= 4.6, `@vueuse/core` >= 14, `@iconify-json/lucide`.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cwdev/pkg-nuxt-app-ui'] })   // registers @nuxt/ui and the Tailwind css entry
```
```vue
<!-- app.vue -->
<UApp><NuxtLayout name="dashboard"><NuxtPage /></NuxtLayout></UApp>
```

Structure follows the mdpm/Satsuma convention: sub-layers under `modules/` (`_core`, `dialogs`, `split`, `data`; `_core` sorts first and holds what every page needs, the others are one concern each). Extend the whole package, or one sub-layer with `'@cwdev/pkg-nuxt-app-ui/modules/_core/nuxt.config.ts'` (a bare subpath does not resolve).

## modules/_core

- **Layout** `dashboard` = `AppDashboard` (`UDashboardGroup` + `AppSidebar` + page + `AppCommandPalette`). Use `AppDashboard` directly from your own layout to keep the default layout name.
- **Sidebar**: `AppSidebar` (collapse to icons from lg, drawer below; ⌘B does the right one) composed of `AppSidebarHeader` (brand), `AppSidebarMenu` (search button + nav), `AppSidebarFooter` (`AppColorModeToggle`). Each is an ordinary component, so an app **overrides any of them by declaring a component with the same name** (earlier `extends` entries and the app win, verified in spike S1) and adopts the rest. `AppSidebar` exposes `#header`, `#default` and `#footer` slots, and `AppDashboard` / the `dashboard` layout forward them as `#sidebar-header`, `#sidebar` and `#sidebar-footer` (each with `collapsed`), so an app fills them from `app.vue` (`<NuxtLayout name="dashboard"><template #sidebar-footer="{ collapsed }">…`) without overriding components. A signed-in user menu is such a fill, or an override of `AppSidebarFooter`.
- **Collapsed state is a cookie** (`navigation.sidebar.collapsedCookie`, default `cw-sidebar-collapsed`), not localStorage: the server renders the same state the browser has, in SSR and SPA alike. (`UDashboardGroup storage` only persists panel sizes.)
- **Navigation** is declarative: `app.config` `navigation.items` are `@nuxt/ui` navigation items plus `permission`. An app that fetches its navigation (mdpm projects, Satsuma resources) passes it as `items` to `AppSidebarMenu` from the layout's `#sidebar` slot (`<template #sidebar="{ collapsed }"><AppSidebarMenu :collapsed :items="nav" /></template>`); the permission filter still applies. Every item gets its label as `aria-label` (collapsed, links are icon-only); the menu is the `Main` navigation landmark and the sidebar the `Sidebar` banner landmark.
- **Permissions**: this layer never imports an RBAC model. `usePermissions().can(requirement)` gates nav items, page actions and tabs; a requirement is an `entity:action` string or a list of them (all required, type `AuthorizationRequirement`); the default allows everything. An authorization layer registers its check as the `permissions` Nuxt plugin provide (`$permissions`), which the composable prefers; this holds wherever that layer sits in `extends`.
- **Command palette**: `useCommandPalette().register(id, () => group | group[], { loading? })` adds groups from any page or layer; getters are reactive and are removed when the calling scope is disposed. A "Navigate" group is built from the nav automatically. The composable also gives `open` and `searchTerm`: load a group's data when the palette first opens (it lives in the layout, so anything it awaited would delay every page), search on the server as the user types (give that group `ignoreFilter`), and pass `loading` to show the spinner meanwhile. Placeholder: `app.config` `commandPalette.placeholder` (a `placeholder` prop wins).
- **`AppPageBase`** (the page's `main` landmark; back buttons are labelled, tabs are the `Sections` navigation, the loading state is a `status`): title/icon (or `route.meta`), breadcrumb with mobile back, `backTo`, route-linked `tabs` (with `badge`), `loading`/`loadingMessage`/`error`/`empty` states, a `#status` slot (always visible before the actions, at every breakpoint: a save state, a badge), `#overlays`, `flush` (no body padding), and the data-driven `actions` prop below. `permission` on actions and tabs.
- **Page content** (flat: one 1px border, no radius, no shadow, so content matches tables, tabs and the detail pane; avoid `UCard`, whose rounded ring does not): `AppPageContent` scrolls, pads and optionally narrows (`width` `sm|md|lg|full`) the body of a content page and stacks its children; use it as the child of an `AppPageBase` with `flush`. `AppSection` is the bordered block (`title`, `description`, `#actions`, `#footer`, `flush` for tables and lists, `tone="danger"`). `AppPropertyList` + `AppProperty` are divided label/value rows (a record's details), flush inside an `AppSection`.
- **Detail pane** (master/detail, Jira-style): give `AppPageBase` a `#detail` slot plus `detail-open`, `detail-title`, `detail-to` (the record's full-page route) and `@close-detail`. The pane sits beside the tab bar and content, under the navbar, so its border runs up alongside the tabs and its header row is level with them. From `lg` up it is docked and its width animates (the list slides over); below that it covers the content and slides in. It stays mounted and `inert` while closed, so it animates both ways, also from closed. Esc closes it. Pure CSS (no media query), so SSR and the browser agree. The consumer owns what is open (usually `?task=` in the URL), the full-page route, and keeping the last record rendered while the pane slides shut. `AppDetailPane` is the component behind it.
- **The default listing page** (build tabular list pages this way; `/tasks` in the template app is the reference): an `AppPageBase` with `flush` and the pane slots, an `AppTable` in list mode with `row-id`, `@select` and `:selected-row-id`, an editor in `#detail`, and `useDetailSelection` holding the state.
  0. `const options = useRouteListOptions<Row>({ page: 1, perPage: 20, orderBy: { name: 'asc' } })` keeps the list state (search, sort, filter, page) in the URL with the shared wire format; bind it to `AppTable`'s `v-model:list-options` and feed it to the query. Only values that differ from the defaults are written; other query parameters (`?task=`) are left alone.
  1. `const detail = useDetailSelection<Row>({ param: 'task', load: id => entity.getOne(id) })`: the open record lives in the URL (`?task=<id>`, `?new=1`), so reload, links and the back button work; it removes an id that no longer exists, and gives `shown` / `shownKey` so the pane keeps the last record while it slides shut and every opening starts a fresh form. `shown` is derived from the loaded record (not set by a watcher), so a loader the server awaits (`useAsyncData`) renders the same pane on the server and in the browser on a reload with `?<param>=<id>`.
  2. **A row click (or Enter / Space on a focused row) opens the record in the pane** (`@select="(_e, row) => detail.select(row.original)"`); the open row is highlighted (`:selected-row-id="detail.selectedId.value"`). Buttons and links inside a row do not trigger it. Because the click already edits, do not add an Edit row action.
  3. Row actions that remain go in an `AppActions` cell (`compact`): Open (the record's full page) and Delete (confirm, then `detail.close()` if it was the open one). The page action "New …" calls `detail.startNew` when a record can be created without extra context.
  4. `#detail` renders the form from `detail.shown.value.record` (null = new) keyed by `detail.shownKey.value`; saving or deleting calls `detail.close`. `detail-to` is the record's full-page route, shown as an "open full page" button.
  Keep a real link (the name) in a cell so the record can be opened in a new tab.
  **The one exception**: a record whose main view is its own child listing (a project and its tasks) navigates on row click instead, and keeps an exposed **Edit** row action that opens the pane (`/projects` in the template app). Any other break from the pattern needs a stated reason.
- **`AppActions`**: the one data-driven action cluster, for page headers (`AppPageBase`'s `actions` prop renders it), table rows, cards. An `AppAction` has `label`, `icon`, `to`, `onSelect`, `color`, `variant`, `disabled`, `loading`, `permission` and `exposed`. After the permission filter: `exposed` actions are buttons (the first solid primary, the rest outline neutral, unless `color`/`variant` say otherwise) and every other action goes in a dropdown. A lone action is always a button; two or more with none exposed put everything in the dropdown.
  ```vue
  <AppPageBase :actions="[
    { label: 'New task', icon: 'i-lucide-plus', exposed: true, onSelect: start },
    { label: 'Export', icon: 'i-lucide-download', onSelect: exportAll },
    { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error', permission: 'tasks:delete', onSelect: remove },
  ]" />

  <!-- a table row: icon-only exposed buttons / a bare ⋯ -->
  <template #actions-cell="{ row }"><AppActions :actions="rowActions(row.original)" compact size="xs" /></template>
  ```
  Props: `actions`, `size` (`xs`/`sm`/`md`), `compact` (dense: ghost icon-only buttons with the label as tooltip, bare ⋯ trigger), `fold-below` (`sm`/`md`/`lg`: below it the whole cluster is one ⋯ menu; the page header uses `md`), `menuLabel`. Breakpoints are CSS only, so SSR markup matches. `AppPageBase`'s `#actions` slot replaces the whole cluster at every breakpoint and receives the raw `actions`; put the default back with `AppActions` (it applies the permission filter and layout, so overrides keep both): `<template #actions="{ actions }"><BadgeStatus /><AppActions :actions="actions" fold-below="md" /></template>`. Overrides own their small-screen behaviour.
- **Theme**: default palette indigo/zinc in the layer's `app.config`; override `ui.colors` in the app (verified: orange/stone beat the default). `brand` (`name`, `icon`, `to`, and `ui` classes appended per part: `{ root, icon, name }`) and `navigation.sidebar` (`resizable`, `collapsedCookie`, `storageKey`) are configurable.

- **User menu**: the dashboard layout renders a component registered as `$authUserMenu` (an authentication layer does that) in the sidebar footer, before the colour toggle, so the app needs no wiring; a `#sidebar-footer` slot passed to the layout replaces it. Without one there is none.
- `error.vue`: the app-wide error page (401, 403, 404, 500): status, title (also the page title), message and a button back to `/`, flat like the rest and outside the dashboard layout.

## modules/dialogs

- `AppDialogConfirm` (`v-model:open`, `title`, `message`, `confirmLabel`, `cancelLabel`, `confirmColor`, `loading`, `@confirm`, `@cancel`, default slot for a body; title and message are the dialog's accessible name and description). Set **`expected`** (and `noun`) and it becomes a type-to-confirm: the confirm button stays disabled until the user types that exact text, the default title is `Delete <noun> “<expected>”?` and the default label `Delete`. Mounted once per page when it carries state.
- `useConfirm()`: promise-style over the same component (Nuxt UI `useOverlay`, needs `<UApp>`), resolving `true` only on confirm: `if (await confirm({ title: 'Discard changes?' })) ...`, `await confirm({ expected: name, noun: 'project', description: 'Its tasks are deleted too.' })`. Options: `title`, `description`, `confirmLabel`, `cancelLabel`, `color`, `expected`, `noun`.

## modules/split

`AppSplitView`: two side-by-side panels with a draggable divider, nothing else.

```vue
<AppSplitView id="editor" :default-size="55">
  <template #first>...</template>
  <template #second>...</template>
</AppSplitView>
```

- Props: `id` (required: stable id for SSR; also the localStorage key of the saved layout), `defaultSize` (first panel's percent, default 50; the second gets the rest; "restore" returns to it), `minSize` (percent, default 20), `collapsible` (default true), `persist` (default true).
- Drag the divider to an edge (or press an arrow/End key on it) and the panel on that side collapses. The grip then shows an arrow towards the way it will open; clicking it restores the default split. Double-clicking the grip resets at any time. Grip and handle are keyboard accessible.
- **Narrow screens are the consumer's job** (tabs, stacking, hiding a pane): the component has no breakpoint logic. Switch with CSS breakpoints (`hidden md:flex`), not a `useMediaQuery` `v-if`: the server cannot know the viewport, so that mismatches on hydration (found while building the demo).
- SSR: every panel gets a default size and the splitter a stable id, as Nuxt UI requires; a saved layout is applied after hydration without warnings.

## modules/data

- `plugins/00.vue-query.ts` (plugin `cw-vue-query`): the app's one `QueryClient` (also `$queryClient`), dehydrated into the SSR payload and hydrated in the browser, cleared on the `auth:changed` hook an authn layer raises. Install `@tanstack/vue-query` in the app; list `cw-vue-query` in `dependsOn` of a plugin that needs the client (Nuxt does not order plugins across layers by file name). The layer also dedupes `vue` and `@tanstack/vue-query` and lets Vite accept `.local`/`.test` dev hostnames.

Data-display pieces that speak the shared list contract (`@cwdev/pkg-ts-core`'s `ListOptions`; peer dependency, types only).

- **`AppTable`**: UTable plus the list contract. Bind `v-model:list-options` and `:total`: header clicks write `orderBy` (click = asc, desc, off for that column alone; Shift+click adds to a multi-column sort, with priority badges), the debounced search box (`searchable`) writes `keyword`, the pager writes `page` ("11–20 of 137"), each resetting to page 1 where it should. Omit `list-options` for a plain table sorted by UTable in the browser. Skeleton rows only while there is nothing to show yet (afterwards UTable's loading bar keeps the rows), `error`, an empty state that knows about filters, `v-model:selected` / `v-model:expanded` with default checkbox/chevron cells for columns with id `select` / `expand`, `row-id`, `bordered`/`rounded`/`striped`, a `#toolbar` slot, and every UTable prop/slot passes through. **Clickable rows**: `@select="(event, row) => …"`; Nuxt UI makes rows Tab-focusable and Enter/Space-activatable and ignores clicks on buttons/links inside them; `AppTable` adds the pointer cursor and a keyboard focus ring, and `selected-row-id` (with `row-id`) highlights the row open elsewhere. Nuxt UI cannot put `aria-selected` on a row, so keep a real link in a cell when the record has its own page (middle click, new tab). An empty header (`header: ''`, the usual actions column) and an empty cell value render nothing, so the table server-renders without a hydration mismatch (see below).
- `AppTableLoader`, `AppCardStat`.
- Origin and decisions (task P2.5): echosys `PTable` was the richer base (multi-sort, selection, expansion, skeleton, pager props), the template's `AppTable` contributed the search box and dual list/plain mode; `PTable`'s icon enum and `Dtos` imports were replaced by lucide names and `@cwdev/pkg-ts-core`, and sort-by-click was changed from additive to replace-by-default.

## Verified

Nuxt 4.6.1 / @nuxt/ui 4.11.3 in the template app. Built up over P2.1–P2.6 (SSR and SPA in dev, no hydration warnings in the dashboard, palette and permission overrides, the table's sort/paging/search/selection) and re-checked after the P2.8 simplification: `nuxt build` and `nuxt generate`; every route returns 200 in the local and server profiles; the server profile applies migrations and serves list/filter requests. In Chrome (dev, local profile), with no console warnings or errors on the pages checked:

- **`AppActions`**: page header (exposed buttons in order, the first solid primary, the rest outline neutral; dropdown holds only the unexposed ones; a permission-denied action absent), below `md` (a 596px same-origin iframe: the cluster is hidden and one ⋯ lists every permitted action, exposed ones included), a lone action, the `#actions` slot override, a table row (`compact`: bare ⋯ with Open/Edit/Delete) and a card header.
- **Dialogs**: `AppDialogConfirm` declarative and `useConfirm()` promise forms, with and without `expected`: a partial match keeps the confirm button disabled, an exact match enables it, Enter submits, confirm resolves `true`.
- **Dashboard**: `#sidebar-footer` filled from `app.vue` through the layout reaches the sidebar with `collapsed` (checked in SSR output).
- Tasks page: the status select round-trips through the URL (`?filter[status][]=done` shows only done rows and the total).

Not verified: real browser windows below 1024px (the Chrome window cannot be resized from automation; narrow checks use an iframe), Nuxt 4.4 / @nuxt/ui 4.6 (mdpm's versions), Safari/Firefox, the split view's pointer drag (a synthetic drag does not move Reka's handle; keyboard collapse and the grip are the exercised paths).

## SSR gotchas found while building it

An empty string rendered by a component inside a fragment breaks hydration: the server writes nothing, Vue hydrates the component against the fragment's closing anchor, loses it, and logs only "Hydration completed but contains mismatches" (no details, so the usual warnings do not point at it). UTable renders every header and cell through TanStack's `FlexRender`, which returns strings as is, so `header: ''` did this on every list page in the server profile. `AppTable` and `AppTableLoader` pass their columns through `hydrationSafeColumns` (tested): an empty header renders nothing, and columns without a `cell` get TanStack's default cell except that an empty value renders nothing. A column's own `cell` function that can return `''` has the same problem (FlexRender renders it as a component): return `null` instead. Slots are not affected: a plain empty text in a slot hydrates.

A colour-mode icon chosen from `useColorMode().value` mismatches on hydration (the server cannot know the preference). `AppColorModeToggle` renders both icons and switches them with `dark:` classes.
