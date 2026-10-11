# @cw/pkg-nuxt-app-ui

Nuxt layer with the dashboard app shell shared by mdpm, Satsuma and the `@cw` template app, on `@nuxt/ui` v4.
Peers: `nuxt` 4, `@nuxt/ui` >= 4.6, `@vueuse/core` >= 14, `@iconify-json/lucide`.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cw/pkg-nuxt-app-ui'] })   // registers @nuxt/ui and the Tailwind css entry
```
```vue
<!-- app.vue -->
<UApp><NuxtLayout name="dashboard"><NuxtPage /></NuxtLayout></UApp>
```

Structure follows the mdpm/Satsuma convention: sub-layers under `modules/` (`shell`, `dialogs`, `split`, `toolbar`). Extend the whole package, or one sub-layer with `'@cw/pkg-nuxt-app-ui/modules/shell/nuxt.config.ts'` (a bare subpath does not resolve).

## modules/shell

- **Layout** `dashboard` = `AppShell` (`UDashboardGroup` + `AppSidebar` + page + `AppCommandPalette`). Use `AppShell` directly from your own layout to keep the default layout name.
- **Sidebar**: `AppSidebar` (collapse to icons from lg, drawer below; ⌘B does the right one) composed of `AppSidebarHeader` (brand), `AppSidebarMenu` (search button + nav), `AppSidebarFooter` (`AppUserMenu` + `AppColorModeToggle`). Each is an ordinary component, so an app **overrides any of them by declaring a component with the same name** (earlier `extends` entries and the app win, verified in spike S1) and adopts the rest. `AppSidebar` also exposes `#header`, `#default` and `#footer` slots.
- **Collapsed state is a cookie** (`shell.sidebar.collapsedCookie`, default `cw-sidebar-collapsed`), not localStorage: the server renders the same state the browser has, in SSR and SPA alike. (`UDashboardGroup storage` only persists panel sizes.)
- **Navigation** is declarative: `app.config` `shell.nav` items are `@nuxt/ui` navigation items plus `permission`. Apps that fetch their navigation (mdpm projects, Satsuma resources) replace `AppSidebarMenu`.
- **Permissions**: the shell never imports an RBAC model. `useShellPermissions().allows(permission)` gates nav items, page actions and tabs; the default allows everything. An authorization layer provides a composable with the same name (listed before this package in `extends`) and wins.
- **Command palette**: `useCommandPalette().register(id, () => group | group[])` adds groups from any page or layer; getters are reactive and are removed when the calling scope is disposed. A "Navigate" group is built from the nav automatically.
- **`AppPageBase`**: superset of the mdpm and Satsuma versions: title/icon (or `route.meta`), breadcrumb with mobile back, `backTo`, `actions` (one button, or a dropdown) plus the `#actions` slot, `mobileActions` + ⋯ menu below md, route-linked `tabs` (with `badge`), `loading`/`loadingMessage`/`error`/`empty` states, `#overlays`, `flush` (no body padding). `permission` on actions and tabs.
- **Theme**: default palette indigo/zinc in the layer's `app.config`; override `ui.colors` in the app (verified: orange/stone beat the default). `shell.appName`, `shell.brand`, `shell.storageKey` and `shell.sidebar.resizable` are configurable.

## modules/dialogs

- `AppConfirmDialog` (`v-model:open`, `title`, `message`, `confirmLabel`, `cancelLabel`, `confirmColor`, `loading`, `@confirm`, `@cancel`, default slot for a body) and `AppTypeToConfirmDialog` (`expected`, `noun`, `message`, `confirmLabel`, `loading`, `@confirm`): the mdpm/Satsuma components, mounted once per page. `AppConfirmDialog` is byte-identical in mdpm and Satsuma; the only change is the additive `cancelLabel` and any button colour for `confirmColor`.
- `useConfirm()` / `useTypeToConfirm()`: promise-style wrappers over the same components (Nuxt UI `useOverlay`, needs `<UApp>`): `if (await useConfirm()({ title: 'Discard changes?' })) ...`, `await useTypeToConfirm()({ expected: name, noun: 'table' })`. Resolve `true` only on confirm. Use the declarative components when a dialog carries state (loading, form body).

## modules/split

`AppSplitView`: two panels with a draggable divider, nothing else.

```vue
<AppSplitView id="editor" orientation="horizontal" :default-size="55">
  <template #first="{ collapsed }">...</template>
  <template #second="{ collapsed, collapse, expand }">...</template>
</AppSplitView>
```

- Props: `id` (required: stable id for SSR; also the localStorage key of the saved layout), `orientation` (`horizontal` side by side, `vertical` stacked), `defaultSize` (first panel's percent, default 50; the second gets the rest; "restore" returns to it), `minSize` (percent, default 20), `collapsible` (default true), `persist` (default true), `disabled`. Events: `layout`, `collapse`, `expand` (`'first' | 'second'`). Exposed: `reset()`, `collapse(panel)`, `collapsed`.
- Drag the divider to an edge (or press an arrow/End key on it) and the panel on that side collapses. The grip then shows an arrow towards the way it will open (right/left, or down/up when vertical); clicking it restores the default split. Double-clicking the grip resets at any time. Grip and handle are keyboard accessible.
- **Narrow screens are the consumer's job** (tabs, stacking, hiding a pane): the component has no breakpoint logic. Switch with CSS breakpoints (`hidden md:flex`), not a `useMediaQuery` `v-if`: the server cannot know the viewport, so that mismatches on hydration (found while building the demo).
- SSR: every panel gets a default size and the splitter a stable id, as Nuxt UI requires; a saved layout is applied after hydration without warnings.

## modules/toolbar

`AppToolbar`: the navbar cluster every page of an app shares, in a fixed order, so pages stay consistent. Put it in `AppPageBase`'s `#right` slot (and pass `:mobile-actions="[]"` so the page chrome does not add a second ⋯).

```vue
<AppPageBase :mobile-actions="[]">
  <template #actions><UButton label="Run" /></template>           <!-- page-specific actions, left of the cluster -->
  <template #right>
    <AppToolbar :items="items" :menu="menu" :mobile-items="mobileItems">
      <template #status><UBadge label="Synced" /></template>      <!-- badges, sync chip -->
    </AppToolbar>
  </template>
</AppPageBase>
```

- **Order**: `items` (icon buttons with tooltips; `active` highlights, `pressed` marks toggles for assistive tech, `to` or `onSelect`) -> divider -> `#status` -> the trailing **⋯ menu** (`menu`: groups of entries, a divider between groups, destructive last with `color: 'error'`).
- **Small screens**: below `md` the buttons are hidden and the same items lead the ⋯ menu, after the page's own `mobileItems`. `fold="true"` forces this, `fold="false"` disables it (`auto` default).
- `permission` on any item or menu entry is checked with `useShellPermissions().allows()`; empty groups disappear.
- Types `ToolbarItem` / `ToolbarMenuItem` are exported from the component.
- Origin: Satsuma's `ProjectToolbar`, minus everything project-specific (the app computes its items; for example Satsuma's Diagram/SQL/Data/Query set and the database chip become `items` and `#status`).

## Verified

Nuxt 4.6.1 / @nuxt/ui 4.11.3 in the template app: SSR and SPA (`NUXT_SSR=false`) in dev, `nuxt build` and `nuxt generate`; no hydration warnings in Chrome (wide viewport, expanded and cookie-collapsed); palette override; permission override of nav/tabs/actions; palette registration and cleanup on navigation. Dialogs: all four flows (declarative and promise, confirm and type-to-confirm, confirm and cancel) clicked through in Chrome, no console warnings. Split view: collapse by button/keyboard, grip click restore, double-click reset, vertical and nested, persisted collapsed layout restored on reload, all without console warnings (a synthetic pointer drag does not move Reka's handle in automation; the keyboard path exercises the same collapse logic). Toolbar: items/toggles update labels, `aria-pressed` and highlight; permission-guarded item and menu entry hidden and empty group dropped; forced fold moves page items + view items into the ⋯ menu in the right order and the entries work; no console warnings. Not yet verified: real viewports below 1024px (fold is verified through the `fold` prop, not a resized window) (drawer), Nuxt 4.4 / @nuxt/ui 4.6 (mdpm's versions), Safari/Firefox.

## SSR gotcha found while building it

A colour-mode icon chosen from `useColorMode().value` mismatches on hydration (the server cannot know the preference). `AppColorModeToggle` renders both icons and switches them with `dark:` classes.
