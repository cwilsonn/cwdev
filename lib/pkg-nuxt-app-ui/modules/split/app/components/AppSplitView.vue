<script setup lang="ts">
import type { SplitterItem } from '@nuxt/ui'

/**
 * Two panels with a draggable divider. Drag the divider to an edge and the panel on that side
 * collapses; the grip then shows an arrow towards the way it will open, and clicking it (or double
 * clicking the grip at any time) restores the default split. Orientation is horizontal (side by side)
 * or vertical (stacked). Deliberately nothing else: what to do on small screens (tabs, stacking, hiding
 * a pane) is the consumer's call.
 *
 * SSR: `id` is required (Nuxt UI needs a stable id on the server) and every panel gets a default size.
 */
const props = withDefaults(defineProps<{
  /** Stable id: names the splitter and, with `persist`, the localStorage key of the saved layout. */
  id: string
  orientation?: 'horizontal' | 'vertical'
  /** First panel's share of the space in percent; the second gets the rest. Also the size "restore" goes back to. */
  defaultSize?: number
  /** Smallest share of either panel in percent before it collapses (when `collapsible`). */
  minSize?: number
  /** Let a panel collapse when its edge is dragged past half its minimum. */
  collapsible?: boolean
  /** Remember the layout across visits. */
  persist?: boolean
  disabled?: boolean
}>(), {
  orientation: 'horizontal',
  defaultSize: 50,
  minSize: 20,
  collapsible: true,
  persist: true,
  disabled: false,
})

const emit = defineEmits<{
  /** Sizes in percent, [first, second]. */
  layout: [sizes: number[]]
  collapse: [panel: 'first' | 'second']
  expand: [panel: 'first' | 'second']
}>()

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
  const now: [boolean, boolean] = [(next[0] ?? 100) < 0.5, (next[1] ?? 100) < 0.5]
  now.forEach((c, i) => {
    if (c !== collapsed.value[i]) emit(c ? 'collapse' : 'expand', i === 0 ? 'first' : 'second')
  })
  collapsed.value = now
  emit('layout', next)
}

/** Back to the default split. (Reka's own expand() only returns to the minimum size.) */
function reset() {
  splitter.value?.panelsRef.forEach((panel, i) => panel.resize(sizes.value[i]!))
}

/** Collapse one side by giving the other everything. */
function collapse(panel: 'first' | 'second') {
  splitter.value?.panelsRef[panel === 'first' ? 0 : 1]?.resize(0)
}

defineExpose({ reset, collapse, collapsed })

const vertical = computed(() => props.orientation === 'vertical')
// Arrow towards where the collapsed panel will open: first panel is left/top, second is right/bottom.
const gripIcon = computed(() => {
  if (collapsed.value[0]) return vertical.value ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'
  if (collapsed.value[1]) return vertical.value ? 'i-lucide-chevron-up' : 'i-lucide-chevron-left'
  return vertical.value ? 'i-lucide-grip-horizontal' : 'i-lucide-grip-vertical'
})
const gripLabel = computed(() => anyCollapsed.value ? 'Restore collapsed panel' : 'Drag to resize; drag to an edge to collapse; double-click to reset')
</script>

<template>
  <USplitter
    :id="id"
    ref="splitter"
    :auto-save-id="persist ? id : null"
    :orientation="orientation"
    :items="items"
    :disabled="disabled"
    class="min-h-0 min-w-0 flex-1"
    :ui="{ panel: 'min-h-0 min-w-0 overflow-hidden' }"
    @layout="onLayout"
  >
    <template #first>
      <slot name="first" :collapsed="collapsed[0]" :collapse="() => collapse('first')" :expand="reset" />
    </template>
    <template #second>
      <slot name="second" :collapsed="collapsed[1]" :collapse="() => collapse('second')" :expand="reset" />
    </template>

    <template #resize-handle>
      <span
        class="absolute bg-(--ui-border) transition-all group-hover:bg-primary group-data-[state=drag]:bg-primary"
        :class="vertical
          ? 'inset-x-0 top-1/2 h-px -translate-y-1/2 group-hover:h-0.5 group-data-[state=drag]:h-0.5'
          : 'inset-y-0 left-1/2 w-px -translate-x-1/2 group-hover:w-0.5 group-data-[state=drag]:w-0.5'"
      />
      <button
        type="button"
        class="absolute flex items-center justify-center rounded-sm border border-default bg-default text-muted transition-colors group-hover:border-primary group-hover:text-primary group-data-[state=drag]:border-primary group-data-[state=drag]:text-primary"
        :class="[
          vertical ? 'left-1/2 top-1/2 h-3.5 w-8 -translate-x-1/2 -translate-y-1/2' : 'left-1/2 top-1/2 h-8 w-3.5 -translate-x-1/2 -translate-y-1/2',
          anyCollapsed ? 'cursor-pointer' : vertical ? 'cursor-row-resize' : 'cursor-col-resize',
        ]"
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
