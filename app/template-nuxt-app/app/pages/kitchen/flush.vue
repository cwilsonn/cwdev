<script setup lang="ts">
definePageMeta({ title: 'Flush page', icon: 'i-lucide-columns-2' })
</script>

<template>
  <AppPageBase flush>
    <div class="grid flex-1 grid-cols-2">
      <div class="border-r border-default p-4">Left pane (edge to edge)</div>
      <div class="p-4">Right pane</div>
    </div>
  </AppPageBase>
</template>
