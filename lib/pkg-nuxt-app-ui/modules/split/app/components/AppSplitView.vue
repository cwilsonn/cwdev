<script setup lang="ts">
import type { SplitterItem } from '@nuxt/ui'

/**
 * Two side-by-side panels with a draggable divider. Drag the divider to an edge and the panel on that side
 * collapses; the grip then shows an arrow towards the way it will open, and clicking it (or double clicking the
 * grip at any time) restores the default split. Deliberately nothing else: what to do on small screens (tabs,
 * stacking, hiding a pane) is the consumer's call.
 *
 * SSR: `id` is required (Nuxt UI needs a stable id on the server) and every panel gets a default size.
 */
const props = withDefaults(defineProps<{
  /** Stable id: names the splitter and, with `persist`, the localStorage key of the saved layout. */
  id: string
  /** First panel's share of the space in percent; the second gets the rest. Also the size "restore" goes back to. */
  defaultSize?: number
  /** Smallest share of either panel in percent before it collapses (when `collapsible`). */
  minSize?: number
  /** Let a panel collapse when its edge is dragged past half its minimum. */
  collapsible?: boolean
  /** Remember the layout across visits. */
  persist?: boolean
}>(), {
  defaultSize: 50,
  minSize: 20,
  collapsible: true,
  persist: true,
})

const splitter = useTemplateRef<{ panelsRef: { resize: (size: number) => void }[] }>('splitter')
const collapsed = ref<[boolean, boolean]>([false, false])
const anyCollapsed = computed(() => collapsed.value[0] || collapsed.value[1])

const sizes = computed(() => [props.defaultSize, 100 - props.defaultSize] as const)
const items = computed<SplitterItem[]>(() => (['first', 'second'] as const).map((slot, i) => ({
  slot,
  defaultSize: sizes.value[i],
  minSize: props.minSize,
  collapsible: props.collapsible,
  collapsedSize: 0,
})))

function onLayout(next: number[]) {
  collapsed.value = [(next[0] ?? 100) < 0.5, (next[1] ?? 100) < 0.5]
}

/** Back to the default split. (Reka's own expand() only returns to the minimum size.) */
function reset() {
  splitter.value?.panelsRef.forEach((panel, i) => panel.resize(sizes.value[i]!))
}

// Arrow towards where the collapsed panel will open: first panel is left, second is right.
const gripIcon = computed(() => collapsed.value[0] ? 'i-lucide-chevron-right' : collapsed.value[1] ? 'i-lucide-chevron-left' : 'i-lucide-grip-vertical')
const gripLabel = computed(() => anyCollapsed.value ? 'Restore collapsed panel' : 'Drag to resize; drag to an edge to collapse; double-click to reset')
</script>

<template>
  <USplitter
    :id="id"
    ref="splitter"
    :auto-save-id="persist ? id : null"
    orientation="horizontal"
    :items="items"
    class="min-h-0 min-w-0 flex-1"
    :ui="{ panel: 'min-h-0 min-w-0 overflow-hidden' }"
    @layout="onLayout"
  >
    <template #first><slot name="first" /></template>
    <template #second><slot name="second" /></template>

    <template #resize-handle>
      <span class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-(--ui-border) transition-all group-hover:w-0.5 group-hover:bg-primary group-data-[state=drag]:w-0.5 group-data-[state=drag]:bg-primary" />
      <button
        type="button"
        class="absolute left-1/2 top-1/2 flex h-8 w-3.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm border border-default bg-default text-muted transition-colors group-hover:border-primary group-hover:text-primary group-data-[state=drag]:border-primary group-data-[state=drag]:text-primary"
        :class="anyCollapsed ? 'cursor-pointer' : 'cursor-col-resize'"
        :aria-label="gripLabel"
        :title="gripLabel"
        @click.stop="anyCollapsed && reset()"
        @dblclick.stop="reset"
      >
        <UIcon :name="gripIcon" class="size-3" />
      </button>
    </template>
  </USplitter>
</template>
