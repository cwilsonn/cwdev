<script setup lang="ts">
/**
 * Body of a content page (dashboard, settings, a record's full page): scrolls, pads and optionally narrows its
 * children, which are stacked with a gap. Compose them from `AppSection`. Use it as the direct child of an
 * `AppPageBase` with `flush`, so the padding is defined here once and not per page. List pages that put a table
 * edge to edge do not need it.
 */
withDefaults(defineProps<{
  /** `sm` for a single form or settings column, `md` for settings, `lg` for a record page with a side column, `full` to fill. */
  width?: 'sm' | 'md' | 'lg' | 'full'
}>(), { width: 'full' })

const MAX_WIDTH = { sm: 'max-w-xl', md: 'max-w-2xl', lg: 'max-w-5xl', full: '' } as const
</script>

<template>
  <div class="min-h-0 flex-1 overflow-auto">
    <div class="mx-auto w-full space-y-4 p-4 sm:p-6" :class="MAX_WIDTH[width]">
      <slot />
    </div>
  </div>
</template>
