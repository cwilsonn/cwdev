<script setup lang="ts" generic="T extends Record<string, any>">
import type { AlertProps, EmptyProps, PaginationProps, TableColumn, TableProps, TableSlots } from '@nuxt/ui'
import type { ListOptions } from '@cwdev/pkg-ts-core'

/**
 * Data table over UTable that speaks the shared list contract.
 *
 *  - **List mode**: bind `v-model:list-options` and `:total`. Header clicks write `orderBy` (several columns:
 *    asc, desc, off; the badge shows priority), the search box writes `keyword`, the pager writes `page`,
 *    each resetting to page 1 where it should. The parent refetches (`useEntity(...).getList` does).
 *  - **Plain mode**: omit `list-options`; UTable sorts the rows you pass in the browser, no pager.
 *
 * Sortable columns (`enableSorting: true`) get a sort header unless you provide `#<column>-header`:
 * click cycles asc, desc, off for that column alone; Shift+click adds it to (or removes it from) a
 * multi-column sort.
 * Every other UTable prop, event and slot passes through. Columns with id `select` / `expand` get default
 * checkbox / chevron cells (`v-model:selected`, `v-model:expanded`).
 *
 * **Clickable rows**: listen to `@select="(event, row) => ..."`. Nuxt UI then makes every row keyboard
 * focusable (Tab) and activatable (Enter / Space), and ignores clicks on buttons, links and inputs inside the
 * row. AppTable adds the pointer cursor and a visible keyboard focus ring, and, with `selected-row-id` (needs
 * `row-id`), highlights the row that is open elsewhere (for example in a detail pane). Nuxt UI offers no way
 * to put `aria-selected` on a row, so put the same information in the row's text if it matters to a screen
 * reader, and keep a real link in a cell when the record also has its own page (middle click, open in a tab).
 */
defineOptions({ inheritAttrs: false })
defineSlots<TableSlots<T> & { toolbar?: () => unknown }>()

const props = withDefaults(defineProps<Omit<TableProps<T>, 'data' | 'columns'> & {
  data?: T[]
  columns?: TableColumn<T>[]
  /** Table body is replaced by skeleton rows only while there is nothing to show yet; otherwise UTable's loading bar. */
  loading?: boolean
  error?: string
  /** Rows matching the filters across all pages (enables the pager). */
  total?: number
  searchable?: boolean
  searchPlaceholder?: string
  emptyProps?: EmptyProps
  errorProps?: AlertProps
  paginationProps?: Omit<Partial<PaginationProps>, 'page' | 'itemsPerPage' | 'total'>
  /** Field whose value identifies a row (translated to getRowId). */
  rowId?: string
  /** Value of `rowId` for the row to highlight as the open one (with `@select` rows). */
  selectedRowId?: string | null
  bordered?: boolean
  rounded?: boolean
  striped?: boolean
  disableSorting?: boolean
}>(), { data: () => [], columns: () => [], striped: true })

const listOptions = defineModel<ListOptions<T, any>>('listOptions')
const expanded = defineModel<Record<string, boolean>>('expanded', { default: () => ({}) })
const selected = defineModel<Record<string, boolean>>('selected', { default: () => ({}) })

const slots = useSlots()
const listMode = computed(() => !!listOptions.value)
const perPage = computed(() => listOptions.value?.perPage ?? 20)
const page = computed(() => listOptions.value?.page ?? 1)

// ---- search (debounced) -------------------------------------------------------------------
const draft = ref(listOptions.value?.keyword ?? '')
watch(() => listOptions.value?.keyword, (k) => { if ((k ?? '') !== draft.value) draft.value = k ?? '' })
let timer: ReturnType<typeof setTimeout> | undefined
watch(draft, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (listOptions.value && (listOptions.value.keyword ?? '') !== v) {
      listOptions.value = { ...listOptions.value, keyword: v || null, page: 1 }
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(timer))

// ---- sorting ------------------------------------------------------------------------------
type SortingState = { id: string, desc: boolean }[]
const sorting = computed<SortingState>({
  get: () => Object.entries(listOptions.value?.orderBy ?? {}).map(([id, dir]) => ({ id, desc: dir === 'desc' })),
  set: (state) => {
    if (!listOptions.value) return
    const orderBy = state.length ? Object.fromEntries(state.map(s => [s.id, s.desc ? 'desc' : 'asc'])) : undefined
    listOptions.value = { ...listOptions.value, page: 1, orderBy: orderBy as ListOptions<T, any>['orderBy'] }
  },
})

type SortColumn = { id: string, getIsSorted: () => 'asc' | 'desc' | false, getSortIndex: () => number }
const sortIcon = (c: SortColumn) => c.getIsSorted() === 'asc' ? 'i-lucide-arrow-up' : c.getIsSorted() === 'desc' ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up-down'
/** asc -> desc -> off. Plain click replaces the whole sort; Shift+click only touches this column's entry. */
function onSort(column: SortColumn, event: MouseEvent) {
  const current = column.getIsSorted()
  const next = current === false ? { id: column.id, desc: false } : current === 'asc' ? { id: column.id, desc: true } : null
  if (event.shiftKey) {
    const others = sorting.value.filter(s => s.id !== column.id)
    const existing = sorting.value.findIndex(s => s.id === column.id)
    const list = [...others]
    if (next) list.splice(existing >= 0 ? Math.min(existing, list.length) : list.length, 0, next)
    sorting.value = list
  } else {
    sorting.value = next ? [next] : []
  }
}

const colKey = (col: TableColumn<T>): string => ((col as { accessorKey?: unknown }).accessorKey as string | undefined) ?? col.id ?? ''
const sortableColumns = computed(() => props.disableSorting
  ? []
  : props.columns.filter(col => col.enableSorting && colKey(col) && !slots[`${colKey(col)}-header`]))

// ---- derived props ------------------------------------------------------------------------
const filtered = computed(() => !!listOptions.value && (!!listOptions.value.keyword || !!listOptions.value.filter || !!listOptions.value.where))
const emptyBind = computed<EmptyProps>(() => ({
  icon: 'i-lucide-inbox',
  title: filtered.value ? 'No results' : 'No data',
  description: filtered.value ? 'Nothing matches the current search or filters.' : 'There is nothing to show yet.',
  ...props.emptyProps,
  variant: 'naked',
  size: 'sm',
}))
const errorBind = computed<AlertProps>(() => ({ title: 'Something went wrong', color: 'error', variant: 'subtle', icon: 'i-lucide-triangle-alert', ...props.errorProps }))
const pagerBind = computed<PaginationProps>(() => ({
  variant: 'ghost', activeVariant: 'soft', activeColor: 'primary', siblingCount: 1, showEdges: true,
  ...props.paginationProps,
  page: page.value, itemsPerPage: perPage.value, total: props.total ?? 0,
}))
const range = computed(() => {
  const total = props.total ?? 0
  return total ? `${(page.value - 1) * perPage.value + 1}–${Math.min(total, page.value * perPage.value)} of ${total}` : ''
})
const showPager = computed(() => listMode.value && (props.total ?? 0) > perPage.value)

const tableBind = computed(() => {
  // Everything this component owns is taken out here; the rest is plain UTable props.
  const {
    data: _d, columns: _c, loading: _l, error: _e, total: _t, searchable: _s, searchPlaceholder: _sp, emptyProps: _ep, errorProps: _er,
    paginationProps: _pp, listOptions: _lo, selected: _sel, expanded: _exp, rowId, selectedRowId: _srid, bordered, rounded, striped, disableSorting, ...rest
  } = props as typeof props & { listOptions?: unknown, selected?: unknown, expanded?: unknown }
  // `@select` rows are clickable: pointer, keyboard focus ring, and the open row highlighted.
  const clickable = !!rest.onSelect
  const consumerTr = rest.meta?.class?.tr
  const trClass = (row: { original: T }) => [
    clickable ? 'cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary' : '',
    // Read at render time (not captured above): UTable calls this while rendering, which is what re-renders rows when the selection moves.
    rowId && props.selectedRowId != null && String(row.original[rowId]) === props.selectedRowId ? 'bg-primary/10' : '',
    typeof consumerTr === 'function' ? consumerTr(row as never) : consumerTr,
  ].filter(Boolean).join(' ')
  return {
    ...rest,
    meta: { ...rest.meta, class: { ...rest.meta?.class, tr: trClass } },
    ...(rowId ? { getRowId: (row: T) => String(row[rowId]) } : {}),
    sortingOptions: { ...(listMode.value ? { manualSorting: true } : {}), ...props.sortingOptions, ...(disableSorting ? { enableSorting: false } : {}) },
    ui: {
      ...rest.ui,
      root: [bordered ? 'border border-default' : '', rounded ? 'rounded-lg' : '', rest.ui?.root],
      tr: [striped ? 'even:bg-muted/50' : '', rest.ui?.tr],
      thead: ['z-5', rest.ui?.thead],
      th: ['px-4! py-2 text-sm', rest.ui?.th],
      td: ['px-4! py-2 text-sm whitespace-normal', rest.ui?.td],
      // Each slot nests the consumer's own value (a string, an array or a replacer) inside an array; Nuxt UI's
      // ClassNameArray type does not model that nesting, though its class merging handles it.
    } as NonNullable<typeof rest.ui>,
  }
})

// Every header and cell goes through FlexRender; see hydrationSafeColumns for why empty strings must not.
const safeColumns = computed(() => hydrationSafeColumns(props.columns))
const forwardedSlots = computed(() => Object.keys(slots).filter(n => n !== 'toolbar' && n !== 'expanded' && n !== 'empty'))
const showSkeleton = computed(() => props.loading && !props.data.length)
</script>

<template>
  <div class="space-y-3">
    <div v-if="(searchable && listMode) || $slots.toolbar" class="flex flex-wrap items-center gap-2">
      <UInput
        v-if="searchable && listMode"
        v-model="draft"
        icon="i-lucide-search"
        :placeholder="searchPlaceholder ?? 'Search…'"
        class="w-full sm:w-64"
        data-1p-ignore
        autocomplete="off"
      />
      <slot name="toolbar" />
    </div>

    <UAlert v-if="error" v-bind="errorBind" :description="error" />

    <AppTableLoader v-else-if="showSkeleton" :columns="columns" :rows="Math.min(perPage, 10)" />

    <template v-else>
      <UTable
        v-model:sorting="sorting"
        v-model:expanded="expanded"
        v-model:row-selection="selected"
        :data="data"
        :columns="safeColumns"
        :loading="loading"
        v-bind="{ ...$attrs, ...tableBind }"
      >
        <template v-for="name in forwardedSlots" :key="name" #[name]="slotData">
          <slot :name="name" v-bind="slotData ?? {}" />
        </template>

        <template v-for="col in sortableColumns" :key="colKey(col)" #[`${colKey(col)}-header`]="{ column }">
          <UChip :text="column.getSortIndex() + 1" :show="sorting.length > 1 && column.getSortIndex() >= 0" size="3xl" inset>
            <UButton
              color="neutral"
              variant="ghost"
              :label="typeof col.header === 'string' ? col.header : colKey(col)"
              :trailing-icon="sortIcon(column)"
              :ui="{ base: 'font-semibold! -ml-2', trailingIcon: 'size-4' }"
              @click="onSort(column, $event)"
            />
          </UChip>
        </template>

        <template v-if="!slots['select-header']" #select-header="{ table }">
          <UCheckbox
            :model-value="table.getIsSomePageRowsSelected() ? 'indeterminate' : table.getIsAllPageRowsSelected()"
            aria-label="Select all rows"
            @update:model-value="(v: boolean | 'indeterminate') => table.toggleAllPageRowsSelected(!!v)"
          />
        </template>
        <template v-if="!slots['select-cell']" #select-cell="{ row }">
          <UCheckbox :model-value="row.getIsSelected()" aria-label="Select row" @update:model-value="(v: boolean | 'indeterminate') => row.toggleSelected(!!v)" />
        </template>
        <template v-if="!slots['expand-cell']" #expand-cell="{ row }">
          <UButton
            :icon="row.getIsExpanded() ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
            :aria-label="row.getIsExpanded() ? 'Collapse' : 'Expand'"
            size="xs"
            color="neutral"
            variant="ghost"
            @click="row.toggleExpanded()"
          />
        </template>
        <template v-if="$slots.expanded" #expanded="slotData">
          <slot name="expanded" v-bind="slotData" />
        </template>
        <template #empty>
          <slot name="empty"><UEmpty v-bind="emptyBind" /></slot>
        </template>
      </UTable>

      <div v-if="showPager" class="flex flex-wrap items-center justify-between gap-2 px-1">
        <span class="text-sm text-muted" data-table="range">{{ range }}</span>
        <UPagination v-bind="pagerBind" @update:page="(p: number) => listOptions && (listOptions = { ...listOptions, page: p })" />
      </div>
    </template>
  </div>
</template>
