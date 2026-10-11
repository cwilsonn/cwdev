<script setup lang="ts">
const props = defineProps<{ status: string }>()

const COLORS: Record<string, 'neutral' | 'info' | 'warning' | 'success' | 'primary'> = {
  planned: 'neutral', active: 'primary', paused: 'warning', done: 'success',
  todo: 'neutral', doing: 'info', review: 'warning',
}
</script>

<template>
  <UBadge :label="props.status" :color="COLORS[props.status] ?? 'neutral'" variant="subtle" class="capitalize" />
</template>
