# UI

The look is flat: **one 1px `border-default`, no radius, no shadow** on every container. Controls (buttons, inputs, badges) keep Nuxt UI's radius; containers do not.

## Page anatomy
- A page is an `AppPageBase` (title or breadcrumb, `tabs`, `actions`, loading/error/empty states). Content pages pass `flush` and put their body in `AppPageContent` (scroll, padding, `width` `sm|md|lg|full`), composed from `AppSection` (header/footer, `flush` for tables, `tone="danger"`), `AppPropertyList` + `AppProperty` (label/value rows) and `AppCardStat`.
- **No `UCard`** (rounded ring). **No `rounded` on tables.** The checker flags both.
- Page actions are data: an `actions` array of `AppAction` (`label`, `icon`, `to`/`onSelect`, `exposed`, `permission`). `exposed` actions are buttons (first solid primary), the rest sit in a dropdown. Never hand-roll button rows; override `#actions` only to add next to `AppActions`.

## Listings (the default for any tabular list)
Follow the recipe in `@cwdev/pkg-nuxt-app-ui` README ("The default listing page"); `/tasks` is the reference.
- `AppTable` in list mode (`v-model:list-options`, `:total`, `row-id`, `searchable`); list state lives in the URL.
- **A row click, Enter or Space opens the record in the detail pane** (`AppPageBase` `#detail`, state in `useDetailSelection`, `?<param>=<id>`). The open row is highlighted. No separate Edit row action: the click already edits.
- Remaining row actions are an `AppActions` cell (`compact`): Open (full page), Delete. A real link in the name cell lets the record open in a new tab.
- The pane's full-page link goes to the record's own route (`detail-to`).
- **Exception, and the only one so far:** a record whose main view is its own child listing (project → its tasks) navigates on row click and keeps an exposed Edit row action that opens the pane. Any other break from the recipe needs a stated reason.

## Detail pane
Docked beside the tab bar from `lg`, covering the content below it; width animates, stays mounted and `inert` while closed, Esc closes. Pure CSS breakpoints. Keep rendering the last record while it slides shut (`useDetailSelection().shown`).

## Forms
- `UForm` with a zod schema and a local `reactive` state; fields in `UFormField`. See `naming.md` for `Form<Domain><Action>`.
- Save: toast `Task saved` / `Task created` on success, `Could not save the task` (error colour) on failure; emit `saved` and let the container decide what happens next.
- A new-record form must not keep what was typed last time: key the form per opening (`useDetailSelection().shownKey`).
- Optional dates: the input speaks `''`, the model speaks `null`. Reka selects reject `''` as a value: use a sentinel for "none".
- Name/identifier inputs: `data-1p-ignore autocomplete="off"`.

## Where a record is edited
Pick by what the page is for, not by habit:
- **From a list** → the detail pane (the list stays as context; see Listings).
- **On the record's own settings page** → the page *is* the editor: an always-editable form (`FormProjectEdit inline`) with **Save and Reset disabled until something changed**. No view/edit toggle (it renders the same data twice and shifts the layout when it flips), no pane or modal on top of a page that already shows the same fields. Read-only facts (created date) go in the section description.
- **A single value** that is read far more than edited (a title, a status) may toggle to an input in place; a whole record never does.
- **No edit modals.** A modal is for a decision (confirm), not for a form.

## Destructive actions
Confirm with `useConfirm({ expected, noun })` (type-to-confirm); toast the outcome; delete a parent's children first when the data layer does not cascade.

## Permissions
- Gate nav items, actions and tabs with `permission: 'entity:action'` (or a list: all required), pages with `definePageMeta({ permissions: 'entity:action' })`. No permission = visible to all; anything that is not such a string is **denied** (fail closed). The UI asks `usePermissions().can()`; an authz layer registers `$permissions`. **An app never defines its own `usePermissions`** (the app wins over layers and would silence the registered check).
- The browser only ever holds its own resolved permissions, never the roles matrix.

## SSR and state
- Do not branch markup on `useMediaQuery`/window size: the server cannot know the viewport. Use CSS breakpoints (`hidden md:flex`).
- Layout state that must match on the server (sidebar collapse) is a cookie, not localStorage.
- Selection, sort, filter, page and search live in the URL so reload, links and the back button work.

## Theming and icons
- **Override a Nuxt UI component through its `ui` prop** (slot name to classes: `:ui="{ trailing: 'pe-px' }"`), or app-wide through `app.config` `ui`. Class merging is built in (tailwind-merge), so the override wins over the theme's own class. Use `class` only for the root's place in the layout (`w-full`, margins). No `:deep()`, `::v-deep` or `!important` against a component's internals; the checker flags them. Find the slot names in the component's generated theme (`.nuxt/ui/<component>.ts`) or its docs.
- Colours only through `app.config` (`ui.colors`); components use semantic tokens (`text-muted`, `bg-default`, `border-default`), never fixed palette classes for chrome.
- Icons are Lucide, `i-lucide-<name>`; an icon-only button has an `aria-label` (and a `title` for a tooltip).

## Accessibility
Clickable rows are keyboard focusable and show a focus ring (`AppTable` does this for `@select`). Icon-only controls are labelled. A hidden pane is `inert`. Nuxt UI cannot put `aria-selected` on a table row, so do not rely on row highlight alone for meaning.
