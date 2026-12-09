<script setup lang="ts">
import type { ButtonProps } from '@nuxt/ui'

/**
 * Confirmation modal. With `expected` it becomes a type-to-confirm: the confirm button stays disabled until
 * the user types that exact text (destructive actions on something with a name).
 */
const open = defineModel<boolean>('open', { default: false })

const props = withDefaults(defineProps<{
  title?: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  confirmColor?: ButtonProps['color']
  loading?: boolean
  /** Exact text the user must type to enable the confirm button. */
  expected?: string
  /** "table", "project"... names the thing in the default title when `expected` is set. */
  noun?: string
}>(), {
  confirmColor: 'error',
  noun: 'resource',
  cancelLabel: 'Cancel',
  loading: false,
})

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const typed = ref('')
const matches = computed(() => props.expected === undefined || typed.value === props.expected)
const heading = computed(() => props.title ?? (props.expected === undefined ? 'Are you sure?' : `Delete ${props.noun} “${props.expected}”?`))
const label = computed(() => props.confirmLabel ?? (props.expected === undefined ? 'Confirm' : 'Delete'))

watch(open, (v) => { if (v) typed.value = '' })

function handleCancel() {
  emit('cancel')
  open.value = false
}

function handleConfirm() {
  if (matches.value) emit('confirm')
}
</script>

<template>
  <!-- title/description as props, not a #header slot: only then are they the dialog's title and description
       (aria-labelledby/-describedby). A #header override leaves the dialog with an empty accessible name. -->
  <UModal
    v-model:open="open"
    :title="heading"
    :description="message || undefined"
    :close="false"
    :ui="{ content: expected === undefined ? 'max-w-sm' : 'max-w-md' }"
  >

    <template v-if="expected !== undefined || $slots.default" #body>
      <slot />
      <form v-if="expected !== undefined" class="flex flex-col gap-2" @submit.prevent="handleConfirm">
        <label class="text-sm text-muted" for="confirm-name">
          Type <code class="font-mono font-semibold text-highlighted">{{ expected }}</code> to confirm. This cannot be undone.
        </label>
        <UInput id="confirm-name" v-model="typed" autofocus autocomplete="off" :placeholder="expected" />
      </form>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton :label="cancelLabel" color="neutral" variant="outline" @click="handleCancel" />
        <UButton :label="label" :color="confirmColor" :disabled="!matches" :loading="loading" @click="handleConfirm" />
      </div>
    </template>
  </UModal>
</template>
