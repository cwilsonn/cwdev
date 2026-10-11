<script setup lang="ts">
/** Overlay body for `useTypeToConfirm()`; do not place it in a template (use AppTypeToConfirmDialog for that). */
const props = defineProps<{
  expected: string
  noun?: string
  message?: string
  confirmLabel?: string
}>()
const emit = defineEmits<{ close: [confirmed: boolean] }>()

const open = ref(true)
watch(open, (v) => { if (!v) emit('close', false) })
</script>

<template>
  <AppTypeToConfirmDialog
    v-model:open="open"
    :expected="props.expected"
    :noun="props.noun"
    :message="props.message"
    :confirm-label="props.confirmLabel"
    @confirm="emit('close', true)"
  />
</template>
