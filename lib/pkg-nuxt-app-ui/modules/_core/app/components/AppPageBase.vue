<script setup lang="ts">
import type { AppAction, PageBreadcrumbItem, PageTab } from '../types/page'

const props = withDefaults(defineProps<{
  title?: string
  icon?: string
  breadcrumb?: PageBreadcrumbItem[]
  backTo?: string
  /** Data-driven page actions, see `AppAction`. Override the `#actions` slot to take over the whole cluster. */
  actions?: AppAction[]
  tabs?: PageTab[]
  loading?: boolean
  loadingMessage?: string
  error?: string | null
  empty?: boolean
  emptyState?: Record<string, unknown>
  /** No body padding: content (e.g. a split view) runs edge to edge under the header/tabs. */
  flush?: boolean
  /** With a `#detail` slot: whether the detail pane (see `AppDetailPane`) is open. */
  detailOpen?: boolean
  detailTitle?: string
  /** Route of the full-page view of the open record. */
  detailTo?: string
  /** Docked width of the detail pane from `lg` up. */
  detailWidth?: string
}>(), {
  actions: () => [],
  tabs: () => [],
  loading: false,
  error: null,
  empty: false,
  emptyState: () => ({}),
  flush: false,
  detailOpen: false,
})
const emit = defineEmits<{ closeDetail: [] }>()

// A `#detail` slot turns the page into master/detail: the pane sits beside the tab bar and the content, under
// the navbar, so its border runs up alongside the tabs. The page is flush then (the content brings its own padding).
const hasDetail = !!useSlots().detail
const flat = computed(() => props.flush || hasDetail)

const route = useRoute()
const { can } = usePermissions()

// Permission-filtered tabs; everything below reads this, never props.tabs. Actions are filtered in AppActions.
const permittedTabs = computed(() =>
  props.tabs.filter(t => can(t.permission)).map(({ permission: _permission, ...tab }) => tab),
)

const effectiveTitle = computed(() => props.title ?? route.meta.title ?? '')
const effectiveIcon = computed(() => props.icon ?? route.meta.icon)

// Mobile breadcrumb helpers
const mobileBreadcrumbBack = computed(() => {
  if (!props.breadcrumb?.length || props.backTo) return null
  return props.breadcrumb.slice(0, -1).reverse().find(b => b.to) ?? null
})
const mobileBreadcrumbCurrent = computed(() =>
  props.breadcrumb?.at(-1)?.label ?? '',
)

const normalizedEmptyProps = computed(() => ({
  icon: 'i-lucide-inbox',
  title: 'Nothing here yet',
  description: 'Nothing to display right now.',
  ...props.emptyState,
}))
</script>

<template>
  <UDashboardPanel role="main" :ui="{ root: 'w-full min-w-0 flex-1 max-w-none', body: ['flex flex-col flex-1 overflow-hidden', flat ? 'p-0 sm:p-0 gap-0' : ''] }">
    <template #header>
      <UDashboardNavbar :ui="{ left: 'flex-1', title: 'flex flex-1 items-center gap-1.5 font-semibold text-highlighted min-w-0 overflow-hidden' }">
        <template #leading>
          <UDashboardSidebarCollapse side="left" />
          <span class="self-stretch shrink-0 border-l border-muted mr-1.5" aria-hidden="true"></span>
          <!-- Back button -->
          <UButton
            v-if="backTo"
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            size="sm"
            :to="backTo"
            aria-label="Back"
          />
          <!-- Mobile breadcrumb back button (only when no backTo already set) -->
          <UButton
            v-else-if="mobileBreadcrumbBack"
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            size="sm"
            class="md:hidden"
            :to="mobileBreadcrumbBack.to"
            :aria-label="`Back to ${mobileBreadcrumbBack.label}`"
          />
          <slot name="leading" />
        </template>

        <template #title>
          <slot name="title">
            <div v-if="breadcrumb?.length" class="min-w-0 flex-1">
              <!-- Desktop: full breadcrumb -->
              <UBreadcrumb
                :items="breadcrumb"
                :ui="{ root: 'min-w-0 hidden md:flex', link: 'truncate' }"
              />
              <!-- Mobile: current segment only -->
              <span class="md:hidden block truncate min-w-0 font-medium text-sm">{{ mobileBreadcrumbCurrent }}</span>
            </div>
            <div
              v-else
              class="flex min-w-0 items-center gap-2"
            >
              <UIcon
                v-if="effectiveIcon"
                :name="effectiveIcon"
                class="size-5 shrink-0 text-primary"
              />
              <span class="truncate">{{ effectiveTitle }}</span>
            </div>
          </slot>
        </template>

        <template #right>
          <!-- Always visible, at every breakpoint, before the actions: a save state, a badge, a live indicator. -->
          <slot name="status" />
          <!-- One slot for the whole cluster; the default renders `actions`. Make an override responsive yourself. -->
          <slot name="actions" :actions="actions">
            <AppActions :actions="actions" fold-below="md" />
          </slot>
        </template>
      </UDashboardNavbar>

      <UNavigationMenu
        v-if="permittedTabs.length && !hasDetail"
        aria-label="Sections"
        :items="permittedTabs"
        highlight
        pill
        class="border-b border-default px-2 sm:px-4"
      />
    </template>

    <template #body>
      <!-- Without a detail slot both wrappers are `contents`, so the layout is unchanged. -->
      <div :class="hasDetail ? 'relative flex min-h-0 flex-1' : 'contents'">
        <div :class="hasDetail ? 'flex min-w-0 flex-1 flex-col' : 'contents'">
          <!-- With a detail pane the tabs live here, so the pane can run up beside them. -->
          <UNavigationMenu
            v-if="permittedTabs.length && hasDetail"
            aria-label="Sections"
            :items="permittedTabs"
            highlight
            pill
            class="h-10 shrink-0 border-b border-default px-2 sm:px-4"
          />
        <slot
          v-if="loading"
          name="loading"
        >
          <div role="status" class="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <UIcon
              name="i-lucide-loader-2"
              class="size-6 animate-spin text-muted"
            />
            <p class="text-sm text-muted">
              {{ loadingMessage ?? 'Loading…' }}
            </p>
          </div>
        </slot>

        <slot
          v-else-if="error"
          name="error"
        >
          <div class="">
            <UAlert
              title="Something went wrong"
              :description="error"
              color="error"
              variant="subtle"
              icon="i-lucide-triangle-alert"
            />
          </div>
        </slot>

        <slot
          v-else-if="empty"
          name="empty"
        >
          <UEmpty v-bind="normalizedEmptyProps" />
        </slot>

        <div v-else class="flex flex-col flex-1 min-h-0 overflow-hidden" :class="flat ? '' : 'p-2'">
          <slot />
        </div>

        </div>
        <AppDetailPane v-if="hasDetail" :open="detailOpen" :title="detailTitle" :to="detailTo" :width="detailWidth" @close="emit('closeDetail')">
          <slot name="detail" />
        </AppDetailPane>
      </div>

      <slot name="overlays" />
    </template>
  </UDashboardPanel>
</template>
