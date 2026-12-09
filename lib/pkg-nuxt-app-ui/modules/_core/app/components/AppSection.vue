<script setup lang="ts">
/**
 * A block of page content: one 1px border, no radius, no shadow, the same edges as tables, tabs and the detail
 * pane. An optional header (title, description, `#actions`) and footer are divided from the body by a border.
 * Prefer this over `UCard`, whose rounded ring does not match the rest of the dashboard.
 */
withDefaults(defineProps<{
  title?: string
  description?: string
  /** No body padding, for a table or a list that brings its own edges. */
  flush?: boolean
  /** Destructive area (delete, reset): error-coloured title and border. */
  tone?: 'default' | 'danger'
}>(), { tone: 'default' })
</script>

<template>
  <section class="border bg-default" :class="tone === 'danger' ? 'border-error/50' : 'border-default'">
    <header v-if="title || $slots.actions" class="flex items-center justify-between gap-3 border-b px-4 py-3" :class="tone === 'danger' ? 'border-error/50' : 'border-default'">
      <div class="min-w-0">
        <h2 class="truncate text-sm font-semibold" :class="tone === 'danger' ? 'text-error' : 'text-highlighted'">
          {{ title }}
        </h2>
        <p v-if="description" class="text-sm text-muted">
          {{ description }}
        </p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
    </header>
    <div :class="flush ? '' : 'p-4'">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="flex items-center justify-between gap-2 border-t px-4 py-3" :class="tone === 'danger' ? 'border-error/50' : 'border-default'">
      <slot name="footer" />
    </footer>
  </section>
</template>
