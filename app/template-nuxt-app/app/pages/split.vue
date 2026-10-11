<script setup lang="ts">
definePageMeta({ title: 'Split view', icon: 'i-lucide-columns-2' })

const h = useTemplateRef<{ reset: () => void, collapse: (p: 'first' | 'second') => void, collapsed: boolean[] }>('h')
const v = useTemplateRef<{ reset: () => void, collapse: (p: 'first' | 'second') => void }>('v')
const events = ref<string[]>([])
const sizes = ref<number[]>([])
</script>

<template>
  <AppPageBase flush>
    <div class="flex min-h-0 flex-1 flex-col">
      <div class="flex flex-wrap items-center gap-2 border-b border-default p-2 text-sm">
        <UButton id="h-collapse-first" label="Collapse left" size="xs" color="neutral" variant="outline" @click="h?.collapse('first')" />
        <UButton id="h-collapse-second" label="Collapse right" size="xs" color="neutral" variant="outline" @click="h?.collapse('second')" />
        <UButton id="h-reset" label="Reset" size="xs" color="neutral" variant="outline" @click="h?.reset()" />
        <span id="sizes" class="text-muted">sizes: {{ sizes.map(s => s.toFixed(0)).join(' / ') }}</span>
        <span id="events" class="text-muted">events: {{ events.join(', ') }}</span>
      </div>

      <AppSplitView id="demo-h" ref="h" :default-size="50" @layout="sizes = $event" @collapse="events.push(`collapse:${$event}`)" @expand="events.push(`expand:${$event}`)">
        <template #first>
          <div class="h-full overflow-auto p-4">Left panel (horizontal split)</div>
        </template>
        <template #second="{ collapsed }">
          <!-- The consumer owns narrow-screen behaviour. Switch with CSS breakpoints, not a media-query v-if:
               the server cannot know the viewport, so a v-if on it mismatches on hydration. -->
          <div class="hidden h-full md:flex">
            <AppSplitView id="demo-v" ref="v" orientation="vertical" :default-size="60">
              <template #first><div class="h-full overflow-auto p-4">Top</div></template>
              <template #second><div class="h-full overflow-auto p-4">Bottom (vertical split, nested)</div></template>
            </AppSplitView>
          </div>
          <div class="p-4 md:hidden">Narrow: the consumer chose a single pane{{ collapsed ? ' (collapsed)' : '' }}</div>
        </template>
      </AppSplitView>
    </div>
  </AppPageBase>
</template>
