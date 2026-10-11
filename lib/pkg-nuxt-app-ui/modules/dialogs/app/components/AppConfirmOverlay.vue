<script setup lang="ts">
import type { ButtonProps } from '@nuxt/ui'

/** Overlay body for `useConfirm()`; do not place it in a template (use AppConfirmDialog for that). */
const props = defineProps<{
  title?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  color?: ButtonProps['color']
}>()
const emit = defineEmits<{ close: [confirmed: boolean] }>()

const open = ref(true)
watch(open, (v) => { if (!v) emit('close', false) })
</script>

<template>
  <AppConfirmDialog
    v-model:open="open"
    :title="props.title"
    :message="props.description"
    :confirm-label="props.confirmLabel"
    :cancel-label="props.cancelLabel"
    :confirm-color="props.color"
    @confirm="emit('close', true)"
  />
</template>
