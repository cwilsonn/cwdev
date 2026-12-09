<script setup lang="ts">
/**
 * The detail side of a master/detail page (Jira, Linear): a record opens beside its list instead of replacing
 * it. Used through `AppPageBase`'s `#detail` slot, which places it next to the tab bar and the page content.
 *
 * From `lg` up the pane is docked and its width animates, so the list slides over to make room; below that it
 * covers the content area and slides in from the right. It stays mounted while closed (so it animates both
 * ways, also from the closed state) and is `inert` then, so nothing in it can be focused or read out. Pure CSS:
 * the server and the browser render the same markup.
 *
 * Content is the consumer's. Keep rendering the last record while closed, otherwise the pane empties as it
 * slides shut.
 */
const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  /** Route of the full-page view of the open record; shows an "open full page" button when set. */
  to?: string
  /** Docked width from `lg` up (any CSS length). */
  width?: string
}>(), {
  title: 'Details',
  width: '26rem',
})
const emit = defineEmits<{ close: [] }>()

// Esc closes the pane; ignored while typing in a field and while the pane is shut.
defineShortcuts({ escape: () => { if (props.open) emit('close') } })
</script>

<template>
  <aside
    class="absolute inset-y-0 right-0 z-10 w-full overflow-hidden bg-default transition-transform duration-200 ease-out motion-reduce:transition-none lg:static lg:inset-auto lg:z-auto lg:translate-x-0 lg:shrink-0 lg:transition-[width] lg:duration-200"
    :class="open ? 'translate-x-0 lg:w-(--detail-width)' : 'pointer-events-none translate-x-full lg:w-0'"
    :style="{ '--detail-width': width }"
    :inert="!open"
    :aria-hidden="!open"
    data-testid="detail-pane"
  >
    <!-- Fixed width inside, so the content does not reflow while the aside grows and shrinks. -->
    <div class="flex h-full w-full flex-col border-l border-default lg:w-(--detail-width)">
      <!-- Same height as the tab bar beside it, so the two rows line up. -->
      <div class="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-default px-4">
        <h2 class="truncate text-sm font-semibold">{{ title }}</h2>
        <div class="flex items-center gap-1">
          <slot name="actions" />
          <UButton v-if="to" :to="to" icon="i-lucide-maximize-2" color="neutral" variant="ghost" size="xs" aria-label="Open full page" title="Open full page" />
          <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="xs" aria-label="Close" title="Close (Esc)" @click="emit('close')" />
        </div>
      </div>
      <div class="min-h-0 flex-1 overflow-auto">
        <slot />
      </div>
    </div>
  </aside>
</template>
