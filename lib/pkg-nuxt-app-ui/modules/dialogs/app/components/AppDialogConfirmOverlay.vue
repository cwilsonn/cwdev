<script setup lang="ts">
import type { ConfirmOptions } from '../composables/useConfirm'

/** Overlay body for `useConfirm()`; do not place it in a template (use AppDialogConfirm for that). */
const props = defineProps<ConfirmOptions>()
const emit = defineEmits<{ close: [confirmed: boolean] }>()

const open = ref(true)
watch(open, (v) => { if (!v) emit('close', false) })
</script>

<template>
  <AppDialogConfirm
    v-model:open="open"
    :title="props.title"
    :message="props.description"
    :confirm-label="props.confirmLabel"
    :cancel-label="props.cancelLabel"
    :confirm-color="props.color"
    :expected="props.expected"
    :noun="props.noun"
    @confirm="emit('close', true)"
  />
</template>
