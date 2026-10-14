<script setup lang="ts">
definePageMeta({ title: 'Split view', icon: 'i-lucide-columns-2' })
</script>

<template>
  <AppPageBase flush>
    <AppSplitView id="demo-split" :default-size="50">
      <template #first>
        <div class="h-full overflow-auto p-4">Left panel. Drag the divider; drag it to an edge to collapse a side, click the grip to restore.</div>
      </template>
      <template #second>
        <!-- The consumer owns narrow-screen behaviour. Switch with CSS breakpoints, not a media-query v-if:
             the server cannot know the viewport, so a v-if on it mismatches on hydration. -->
        <div class="h-full overflow-auto p-4">Right panel</div>
      </template>
    </AppSplitView>
  </AppPageBase>
</template>
