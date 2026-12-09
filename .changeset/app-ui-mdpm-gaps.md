---
"@cwdev/pkg-nuxt-app-ui": minor
---

What adopting the package in mdpm needed:
- Accessibility from mdpm's audit: `AppPageBase` is the `main` landmark, its back buttons are labelled, its tabs are the `Sections` navigation and its loading state a `status`; `AppSidebar` is the `Sidebar` banner landmark; the menu is the `Main` navigation and every item carries its label as `aria-label` (collapsed links are icon-only); the brand name stays for screen readers when the sidebar is collapsed; the ⌘K hint is hidden from them.
- `AppPageBase` `#status` slot: always visible before the actions, at every breakpoint.
- `AppSidebarMenu` `items`: navigation an app fetches, passed from the layout's `#sidebar` slot.
- `useCommandPalette()` gives `open`, `searchTerm` and `loading`, and `register()` takes `{ loading }`, so a source can load lazily and search on the server. The placeholder can now come from `app.config` `commandPalette.placeholder` (the prop still wins). **Breaking:** `AppCommandPalette`'s `v-model:search-term` is gone; read or set `useCommandPalette().searchTerm` instead.
- `brand.ui` classes per part (`root`, `icon`, `name`).
- `error.vue` sets the page title.
- `AppDialogConfirm` passes its heading and message as the modal's title and description, so the dialog has an accessible name (a `#header` slot left it empty); still no close button beside Cancel.
